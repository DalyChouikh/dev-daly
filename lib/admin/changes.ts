import { type Content, type Project, SECTION_IDS, type SectionId } from "@/lib/content";

/** How the admin names each part of the content. */
export const SECTION_NAMES: Record<SectionId, string> = {
  projects: "Projects",
  story: "Story",
  experience: "Experience",
  education: "School",
  community: "Community",
  certifications: "Certificates",
  languages: "Languages",
  skills: "Skills",
  profile: "Contact details",
  headings: "Section titles",
};

type Json = string | number | boolean | null | undefined | readonly Json[] | { readonly [key: string]: Json };

/** Compares content by value. The order of keys does not matter, the order of lists does. */
export function isSame(a: Json, b: Json): boolean {
  if (a === b) return true;
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) return false;
  if (Array.isArray(a) || Array.isArray(b)) {
    return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((item, index) => isSame(item, b[index]));
  }
  const [left, right] = [a as Record<string, Json>, b as Record<string, Json>];
  return [...new Set([...Object.keys(left), ...Object.keys(right)])].every((key) => isSame(left[key], right[key]));
}

/** Sections that differ between two versions of the content. */
export function changedSections(before: Content, after: Content): SectionId[] {
  return SECTION_IDS.filter((id) => !isSame(before[id], after[id]));
}

/** Copies the given sections and leaves out the rest. */
export function pickSections(content: Content, ids: readonly SectionId[]): Partial<Content> {
  return Object.fromEntries(ids.map((id) => [id, content[id]]));
}

function describeProjects(before: readonly Project[], after: readonly Project[]): string {
  const known = new Map(before.map((project) => [project.id, project]));
  const added = after.filter(({ id }) => !known.has(id)).map(({ name }) => `${name} added`);
  const removed = before.filter(({ id }) => !after.some((project) => project.id === id)).map(({ name }) => `${name} removed`);
  const edited = after.filter((project) => known.has(project.id) && !isSame(known.get(project.id), project)).map(({ name }) => name);
  return [...edited, ...added, ...removed].join(", ");
}

/** What a changed section says in the list of changes. */
export function describeChange(id: SectionId, before: Content, after: Content): string {
  const name = SECTION_NAMES[id];
  return id === "projects" ? `${name}: ${describeProjects(before.projects, after.projects) || "order"}` : name;
}

/**
 * Moves a draft on top of content that was published after the draft began. Sections edited on
 * both sides keep the draft's version and are reported, so nothing is replaced silently.
 */
export function rebaseDraft(base: Content, latest: Content, draft: Content): { content: Content; conflicts: SectionId[] } {
  const mine = changedSections(base, draft);
  const conflicts = changedSections(base, latest).filter((id) => mine.includes(id) && !isSame(latest[id], draft[id]));
  return { content: { ...latest, ...pickSections(draft, mine) }, conflicts };
}

/** Clips and still pictures that the projects show, as files in the repository. */
export function mediaFiles(projects: readonly Project[]): string[] {
  return projects.flatMap(({ room }) => room?.clips.flatMap(({ src, poster }) => [`public${src}`, `public${poster}`]) ?? []);
}
