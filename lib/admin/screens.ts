import { isSame } from "@/lib/admin/changes";
import { RESUME_FILE } from "@/lib/admin/files";
import type { PreviewFocus } from "@/lib/admin/preview-channel";
import type { Content, Headings, SectionId } from "@/lib/content";

export interface Screen {
  href: string;
  name: string;
  /** The content edited here: a whole section, one section title, or the résumé file. */
  parts: readonly (SectionId | `headings.${keyof Headings}` | typeof RESUME_FILE)[];
  /** What the preview shows when the screen opens. */
  focus: PreviewFocus;
}

const PROJECTS_SCREEN: Screen = { href: "/admin", name: "Projects", parts: ["projects", "headings.projects"], focus: { kind: "scene", id: "room" } };

/** The admin's screens, in the order of the site. */
export const SCREENS: readonly Screen[] = [
  { href: "/admin/story", name: "Story", parts: ["story"], focus: { kind: "scene", id: "intro" } },
  PROJECTS_SCREEN,
  { href: "/admin/experience", name: "Experience", parts: ["experience", "headings.experience"], focus: { kind: "section", id: "experience" } },
  { href: "/admin/skills", name: "Skills", parts: ["skills", "headings.skills"], focus: { kind: "section", id: "skills" } },
  {
    href: "/admin/background",
    name: "School and community",
    parts: ["education", "community", "certifications", "languages", "headings.background"],
    focus: { kind: "section", id: "background" },
  },
  { href: "/admin/contact", name: "Contact and résumé", parts: ["profile", "headings.contact", RESUME_FILE], focus: { kind: "section", id: "contact" } },
];

const PROJECT_PATH = "/admin/projects/";

/** The screen a page belongs to. A single project keeps the Projects entry marked and is opened in the preview. */
export function screenOfPath(pathname: string): Screen | undefined {
  if (pathname.startsWith(PROJECT_PATH)) return { ...PROJECTS_SCREEN, focus: { kind: "project", id: decodeURIComponent(pathname.slice(PROJECT_PATH.length)) } };
  return SCREENS.find(({ href }) => href === pathname);
}

/** Whether anything on a screen differs from the published content. Files are not part of the content. */
export function isScreenChanged({ parts }: Screen, before: Content, after: Content): boolean {
  return parts.some((part) => {
    if (part === RESUME_FILE) return false;
    const [section, heading] = part.split(".") as [SectionId, keyof Headings | undefined];
    return heading ? before.headings[heading] !== after.headings[heading] : !isSame(before[section], after[section]);
  });
}

/** Where a problem can be fixed, from its path in the content. */
export function screenOfProblem(path: string, projects: readonly { id: string; name: string }[]): { href: string; name: string } {
  const [section, index] = path.split(".");
  const project = section === "projects" ? projects[Number(index)] : undefined;
  if (project) return { href: `${PROJECT_PATH}${project.id}`, name: project.name || "New project" };
  const { href, name } = SCREENS.find(({ parts }) => parts.some((part) => path === part || path.startsWith(`${part}.`))) ?? PROJECTS_SCREEN;
  return { href, name };
}
