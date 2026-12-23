"use client";

import { type FormEvent, useEffect, useState } from "react";
import { Portfolio } from "@/components/Portfolio";
import { listenForContent, type PreviewFocus } from "@/lib/admin/preview-channel";
import type { Content } from "@/lib/content";
import { topOfMoment } from "@/lib/world/scrolling";
import { PROJECTS_AT, STORY_SCENE_IDS, STORY_SCENES } from "@/lib/world/timeline";

const CHECK_INTERVAL = 100;

/** Waits for the page to reach a state that no event reports. Answers false when something else is shown first. */
async function until(isReady: () => boolean, signal: AbortSignal): Promise<boolean> {
  while (!signal.aborted) {
    if (isReady()) return true;
    await new Promise((resolve) => setTimeout(resolve, CHECK_INTERVAL));
  }
  return false;
}

/** When a scene's words are fully visible. */
function momentOf(sceneId: string): number {
  const id = STORY_SCENE_IDS.find((scene) => scene === sceneId);
  if (!id || id === "intro") return 0;
  if (id === "room") return PROJECTS_AT;
  const { from, to } = STORY_SCENES[id];
  return (from + to) / 2;
}

/** Brings one part of the site into view, and opens it if it is a project in the room. */
async function show({ kind, id }: PreviewFocus, signal: AbortSignal): Promise<void> {
  const world = document.querySelector<HTMLElement>(".world");
  if (!world || !(await until(() => world.dataset.status !== "loading", signal))) return;
  const scrollToMoment = (moment: number) => window.scrollTo({ top: topOfMoment(world, moment), behavior: "instant" });
  const tag = kind === "project" ? document.querySelector<HTMLButtonElement>(`[data-tag="${id}"]`) : null;

  if (tag) {
    scrollToMoment(PROJECTS_AT);
    // Name tags can be used once the camera has arrived in the room.
    if (!(await until(() => tag.tabIndex === 0, signal))) return;
    tag.focus();
    tag.click();
    return;
  }
  // Escape closes an open project.
  window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
  if (kind === "scene") scrollToMoment(momentOf(id));
  else {
    const listed = document.querySelector(`#more-projects [data-project="${id}"]`);
    const section = document.getElementById(kind === "section" ? id : "more-projects");
    (listed ?? section)?.scrollIntoView({ behavior: "instant", block: listed ? "center" : "start" });
  }
}

/** The site inside the admin. It shows the draft it is sent and never sends the contact form. */
export function PreviewFrame() {
  const [content, setContent] = useState<Content | null>(null);
  const [focus, setFocus] = useState<PreviewFocus | null>(null);
  const hasContent = content !== null;
  // A project that enters or leaves the room is found in another part of the site.
  const place = focus?.kind === "project" ? content?.projects.find(({ id }) => id === focus.id)?.place : undefined;

  useEffect(
    () =>
      listenForContent((message) => {
        setContent(message.content);
        // Typing sends the same focus again, which must not move the page.
        setFocus((current) => (current?.kind === message.focus.kind && current.id === message.focus.id ? current : message.focus));
      }),
    [],
  );

  // Switching between phone and computer moves everything, so the same part is found again.
  useEffect(() => {
    let width = window.innerWidth;
    const onResize = () => {
      if (window.innerWidth === width) return;
      width = window.innerWidth;
      setFocus((current) => current && { ...current });
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    if (!hasContent || !focus) return;
    const controller = new AbortController();
    void show(focus, controller.signal);
    return () => controller.abort();
  }, [hasContent, focus, place]);

  if (!content) return null;
  const refuse = (event: FormEvent) => {
    event.preventDefault();
    event.stopPropagation();
  };
  return (
    <div onSubmitCapture={refuse}>
      <Portfolio content={content} />
    </div>
  );
}
