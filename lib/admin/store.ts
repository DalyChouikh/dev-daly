import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { z } from "zod";
import { mediaFiles, SECTION_NAMES } from "@/lib/admin/changes";
import { MEDIA_FOLDER } from "@/lib/admin/files";
import { commit, GitHubError, readHead, readText, readTree, storeFile, type TreeChange, type TreeFile } from "@/lib/admin/github";
import { type Content, ContentSchema, SECTION_IDS, type SectionId } from "@/lib/content";
import { listInWords } from "@/lib/portfolio";

/** The published content and the version it came from. */
export interface Published {
  revision: string;
  content: Content;
}

const UploadedFileSchema = z.object({ path: z.string(), id: z.string().regex(/^[a-f0-9]{40}$|^local$/) });

/** Only the sections that changed, and the files uploaded for them. */
export const PublishRequestSchema = z.object({
  revision: z.string().regex(/^[a-f0-9]{40}$|^local$/),
  sections: ContentSchema.partial(),
  files: UploadedFileSchema.array(),
});
export type PublishRequest = z.infer<typeof PublishRequestSchema>;

/** Where the admin reads and publishes content. */
export interface ContentStore {
  /** The branch that changes go to, or null when they are written to files on this computer. */
  readonly branch: string | null;
  read(): Promise<Published>;
  /** Keeps a file until it is published, and returns its id. */
  upload(path: string, bytes: Buffer): Promise<string>;
  publish(request: PublishRequest): Promise<Published>;
}

/** Someone published these sections after the draft began. */
export class ConflictError extends Error {
  constructor(readonly latest: Published) {
    super("The site changed since you opened the admin.");
  }
}

const dataFile = (id: SectionId) => `data/${id}.json`;
const toJson = (section: Content[SectionId]) => `${JSON.stringify(section, null, 2)}\n`;
const changedIds = (sections: PublishRequest["sections"]) => SECTION_IDS.filter((id) => sections[id] !== undefined);

/** Reads every section with the given function and checks the result. */
async function readSections(readSection: (id: SectionId) => Promise<string>): Promise<Content> {
  const sections = await Promise.all(SECTION_IDS.map(async (id) => [id, JSON.parse(await readSection(id))] as const));
  return ContentSchema.parse(Object.fromEntries(sections));
}

/** Clips that nothing shows any more after publishing. */
function unusedMedia(before: Content, after: Content): string[] {
  const used = new Set(mediaFiles(after.projects));
  return [...new Set(mediaFiles(before.projects))].filter((path) => !used.has(path));
}

function checkMediaExists(content: Content, available: ReadonlySet<string>): void {
  const missing = mediaFiles(content.projects).find((path) => !available.has(path));
  if (missing) throw new Error(`${missing.replace(`${MEDIA_FOLDER}/`, "")} was never uploaded. Add the clip again.`);
}

/** Publishes by writing the files on this computer. Used while developing. */
function createLocalStore(folder: string): ContentStore {
  const read = async (): Promise<Published> => ({
    revision: "local",
    content: await readSections((id) => readFile(join(/* turbopackIgnore: true */ folder, dataFile(id)), "utf-8")),
  });
  return {
    branch: null,
    read,
    async upload(path, bytes) {
      const file = join(/* turbopackIgnore: true */ folder, path);
      await mkdir(dirname(file), { recursive: true });
      await writeFile(file, bytes);
      return "local";
    },
    async publish({ sections }) {
      const before = await read();
      const content = { ...before.content, ...sections };
      await Promise.all(changedIds(sections).map((id) => writeFile(join(/* turbopackIgnore: true */ folder, dataFile(id)), toJson(content[id]))));
      await Promise.all(unusedMedia(before.content, content).map((path) => rm(join(/* turbopackIgnore: true */ folder, path), { force: true })));
      return { revision: "local", content };
    },
  };
}

const shaOf = (files: readonly TreeFile[], path: string) => files.find((file) => file.path === path)?.sha;

/** Publishes as one commit on GitHub. Vercel then builds the site from it. */
function createGitHubStore(branch: string): ContentStore {
  const readFrom = (files: readonly TreeFile[]) =>
    readSections((id) => {
      const sha = shaOf(files, dataFile(id));
      if (!sha) throw new Error(`${dataFile(id)} does not exist on the branch "${branch}".`);
      return readText(sha);
    });

  return {
    branch,
    async read() {
      const revision = await readHead(branch);
      return { revision, content: await readFrom((await readTree(revision)).files) };
    },
    upload: (_path, bytes) => storeFile(bytes),
    async publish({ revision, sections, files }) {
      const head = await readHead(branch);
      const tree = await readTree(head);
      const before = await readFrom(tree.files);
      const latest: Published = { revision: head, content: before };
      const ids = changedIds(sections);
      if (head !== revision) {
        const { files: baseFiles } = await readTree(revision);
        if (ids.some((id) => shaOf(baseFiles, dataFile(id)) !== shaOf(tree.files, dataFile(id)))) throw new ConflictError(latest);
      }

      const content = { ...before, ...sections };
      const existing = new Set(tree.files.map(({ path }) => path));
      checkMediaExists(content, new Set([...existing, ...files.map(({ path }) => path)]));
      const changes: TreeChange[] = [
        ...ids.map((id) => ({ path: dataFile(id), content: toJson(content[id]) })),
        ...files.map(({ path, id }) => ({ path, sha: id })),
        ...unusedMedia(before, content)
          .filter((path) => existing.has(path))
          .map((path) => ({ path, sha: null })),
      ];
      const names = [...ids.map((id) => SECTION_NAMES[id].toLowerCase()), ...(files.some(({ path }) => path.endsWith(".pdf")) ? ["résumé"] : [])];
      try {
        const commitSha = await commit({ branch, parent: head, parentTree: tree.sha, message: `content: update ${listInWords(names)}`, changes });
        return { revision: commitSha, content };
      } catch (error) {
        // GitHub answers 422 when the branch moved while the commit was being made.
        if (error instanceof GitHubError && error.status === 422) throw new ConflictError(latest);
        throw error;
      }
    },
  };
}

/**
 * Chooses the store for this environment. A Vercel preview edits its own branch, so trying
 * things there never changes the live site.
 */
export function getContentStore(): ContentStore {
  const folder = process.env.ADMIN_CONTENT_DIR ?? (process.env.NODE_ENV === "development" ? process.cwd() : undefined);
  if (folder) return createLocalStore(folder);
  const branch = process.env.VERCEL_GIT_COMMIT_REF;
  if (!branch && process.env.VERCEL_ENV === "preview") {
    throw new Error("This preview does not know its branch. Turn on “Automatically expose System Environment Variables” in the Vercel project.");
  }
  return createGitHubStore(branch ?? "main");
}
