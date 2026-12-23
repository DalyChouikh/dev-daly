"use client";

import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { changedSections, mediaFiles, pickSections, rebaseDraft } from "@/lib/admin/changes";
import { clearDraft, loadDraft, saveDraft } from "@/lib/admin/draft-storage";
import { RESUME_FILE } from "@/lib/admin/files";
import type { PreviewFocus } from "@/lib/admin/preview-channel";
import type { Published } from "@/lib/admin/store";
import { type Content, ContentSchema, SECTION_IDS, type SectionId } from "@/lib/content";

export type PublishStatus =
  | { step: "idle" | "uploading" | "saving" | "building" | "live" | "slow" }
  /** Nothing was published. The changes are still here. */
  | { step: "failed"; message: string };

interface DraftFile {
  blob: Blob;
  /** Shows the file in this browser before it is published. */
  url: string;
}

interface Draft {
  revision: string;
  /** The published content the draft started from. */
  base: Content;
  content: Content;
  files: Record<string, DraftFile>;
}

interface DraftContextValue {
  /** The branch changes go to, or null while developing. */
  branch: string | null;
  /** Whether this deployment can write with AI. */
  canWrite: boolean;
  base: Content;
  content: Content;
  files: Record<string, DraftFile>;
  update: <Id extends SectionId>(id: Id, value: Content[Id]) => void;
  addFiles: (files: readonly { path: string; blob: Blob }[]) => void;
  changes: SectionId[];
  hasChanges: boolean;
  /** What is wrong, by path, for example "projects.2.room.labels.tape". */
  problems: ReadonlyMap<string, string>;
  /** Shows every problem, also in fields nobody touched yet. */
  showProblems: boolean;
  revealProblems: () => void;
  /** Sections that someone else published while this draft was open. */
  conflicts: SectionId[];
  acceptPublished: (id: SectionId) => void;
  /** Changes whenever the content was replaced from outside, so fields start fresh. */
  generation: number;
  status: PublishStatus;
  publish: () => Promise<void>;
  discard: () => void;
  focus: PreviewFocus;
  setFocus: (focus: PreviewFocus) => void;
}

const DraftContext = createContext<DraftContextValue | null>(null);

const LOCAL_DRAFT = "this computer";
const SAVE_DELAY = 400;
const LIVE_CHECK_INTERVAL = 8_000;
const LIVE_CHECK_LIMIT = 45;

/** Reads and changes the unpublished content. */
export function useDraft(): DraftContextValue {
  const draft = useContext(DraftContext);
  if (!draft) throw new Error("useDraft only works inside the admin workspace");
  return draft;
}

const startDraft = ({ revision, content }: Published): Draft => ({ revision, base: content, content, files: {} });

const withUrls = (files: Record<string, Blob>): Record<string, DraftFile> =>
  Object.fromEntries(Object.entries(files).map(([path, blob]) => [path, { blob, url: URL.createObjectURL(blob) }]));

const pause = (milliseconds: number) => new Promise((resolve) => setTimeout(resolve, milliseconds));

/** Waits until the site answers with the new commit. A build usually takes about a minute. */
async function waitUntilLive(revision: string): Promise<boolean> {
  for (let check = 0; check < LIVE_CHECK_LIMIT; check += 1) {
    await pause(LIVE_CHECK_INTERVAL);
    const response = await fetch("/api/admin/version", { cache: "no-store" }).catch(() => null);
    const answer: { commit?: string | null } = response?.ok ? await response.json() : {};
    if (answer.commit === revision) return true;
  }
  return false;
}

interface DraftProviderProps {
  published: Published;
  branch: string | null;
  canWrite: boolean;
  children: ReactNode;
}

/** Holds everything that is not published yet, keeps it in this browser, and publishes it together. */
export function DraftProvider({ published, branch, canWrite, children }: DraftProviderProps) {
  const [draft, setDraft] = useState(() => startDraft(published));
  const [loaded, setLoaded] = useState(false);
  const [generation, setGeneration] = useState(0);
  const [showProblems, setShowProblems] = useState(false);
  const [conflicts, setConflicts] = useState<SectionId[]>([]);
  const [status, setStatus] = useState<PublishStatus>({ step: "idle" });
  const [focus, setFocus] = useState<PreviewFocus>({ kind: "scene", id: "intro" });
  const storageKey = branch ?? LOCAL_DRAFT;

  /** Puts a draft on top of newer content and says where both sides changed. */
  const moveOnto = useCallback((latest: Published, old: Pick<Draft, "base" | "content" | "files">) => {
    const { content, conflicts: both } = rebaseDraft(old.base, latest.content, old.content);
    setDraft({ revision: latest.revision, base: latest.content, content, files: old.files });
    setConflicts(both);
    setGeneration((count) => count + 1);
  }, []);

  useEffect(() => {
    let left = false;
    async function restore() {
      // Private windows can refuse storage. The admin then works without a backup.
      const stored = await loadDraft(storageKey).catch(() => undefined);
      if (left) return;
      // A draft from an older version of the admin can miss whole sections.
      if (stored && SECTION_IDS.every((id) => id in stored.content && id in stored.base)) moveOnto(published, { ...stored, files: withUrls(stored.files) });
      setLoaded(true);
    }
    void restore();
    return () => {
      left = true;
    };
  }, [storageKey, published, moveOnto]);

  const { base, content, files, revision } = draft;
  const changes = useMemo(() => changedSections(base, content), [base, content]);
  const hasChanges = changes.length > 0 || RESUME_FILE in files;

  useEffect(() => {
    if (!loaded) return;
    const timer = setTimeout(() => {
      const blobs = Object.fromEntries(Object.entries(files).map(([path, { blob }]) => [path, blob]));
      const saving = hasChanges ? saveDraft(storageKey, { revision, base, content, files: blobs }) : clearDraft(storageKey);
      saving.catch(() => undefined);
    }, SAVE_DELAY);
    return () => clearTimeout(timer);
  }, [loaded, storageKey, revision, base, content, files, hasChanges]);

  const problems = useMemo(() => {
    const result = ContentSchema.safeParse(content);
    return new Map(result.success ? [] : result.error.issues.map(({ path, message }) => [path.join("."), message]));
  }, [content]);

  const revealProblems = useCallback(() => setShowProblems(true), []);

  const update = useCallback(<Id extends SectionId>(id: Id, value: Content[Id]) => {
    setDraft((current) => ({ ...current, content: { ...current.content, [id]: value } }));
    setStatus({ step: "idle" });
  }, []);

  const addFiles = useCallback((added: readonly { path: string; blob: Blob }[]) => {
    const entries = withUrls(Object.fromEntries(added.map(({ path, blob }) => [path, blob])));
    setDraft((current) => ({ ...current, files: { ...current.files, ...entries } }));
    setStatus({ step: "idle" });
  }, []);

  async function upload(path: string, blob: Blob): Promise<{ path: string; id: string }> {
    const response = await fetch(`/api/admin/files?path=${encodeURIComponent(path)}`, { method: "POST", body: blob });
    const answer: { id?: string; error?: string } = await response.json();
    if (!answer.id) throw new Error(answer.error ?? "The upload failed");
    return { path, id: answer.id };
  }

  async function publish(): Promise<void> {
    const used = new Set([...mediaFiles(content.projects), RESUME_FILE]);
    const waiting = Object.entries(files).filter(([path]) => used.has(path));
    try {
      setStatus({ step: "uploading" });
      const uploaded = [];
      for (const [path, { blob }] of waiting) uploaded.push(await upload(path, blob));
      setStatus({ step: "saving" });
      const response = await fetch("/api/admin/publish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ revision, sections: pickSections(content, changes), files: uploaded }),
      });
      const answer: Partial<Published> & { error?: string; latest?: Published } = await response.json();
      if (answer.latest) {
        moveOnto(answer.latest, draft);
        setStatus({ step: "failed", message: "Something newer was published since you started. Your changes are now on top of it. Look at them once more, then publish again." });
        return;
      }
      if (!answer.revision || !answer.content) throw new Error(answer.error ?? "Publishing failed");
      setDraft(startDraft({ revision: answer.revision, content: answer.content }));
      setConflicts([]);
      setShowProblems(false);
      setGeneration((count) => count + 1);
      if (!branch) {
        setStatus({ step: "live" });
        return;
      }
      setStatus({ step: "building" });
      setStatus({ step: (await waitUntilLive(answer.revision)) ? "live" : "slow" });
    } catch (error) {
      setStatus({ step: "failed", message: error instanceof Error ? error.message : "Publishing failed" });
    }
  }

  function discard() {
    setDraft(startDraft({ revision, content: base }));
    setConflicts([]);
    setShowProblems(false);
    setGeneration((count) => count + 1);
    setStatus({ step: "idle" });
  }

  function acceptPublished(id: SectionId) {
    update(id, base[id]);
    setConflicts((current) => current.filter((conflict) => conflict !== id));
    setGeneration((count) => count + 1);
  }

  return (
    <DraftContext
      value={{
        branch,
        canWrite,
        base,
        content,
        files,
        update,
        addFiles,
        changes,
        hasChanges,
        problems,
        showProblems,
        revealProblems,
        conflicts,
        acceptPublished,
        generation,
        status,
        publish,
        discard,
        focus,
        setFocus,
      }}
    >
      {children}
    </DraftContext>
  );
}
