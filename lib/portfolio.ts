import { compareDesc, isValid, parse } from "date-fns";
import { enUS } from "date-fns/locale";
import type { Experience, Project, RoomDisplay } from "@/lib/types";

/** What the room and its panel show about a project. */
export interface RoomProject {
  id: string;
  name: string;
  room: RoomDisplay;
  liveUrl: string;
  githubUrl: string;
}

/** The name visitors see, which can differ from the repository's name. */
export function projectName({ displayTitle, title }: Project): string {
  return displayTitle ?? title;
}

/** Projects with a place in the 3D room, in published order. Two projects cannot share a spot. */
export function getRoomProjects(projects: readonly Project[]): RoomProject[] {
  const taken = new Map<string, string>();
  return projects.flatMap((project) => {
    const { id, room, liveUrl, githubUrl } = project;
    if (!room) return [];
    const neighbour = taken.get(room.spot);
    if (neighbour) throw new Error(`${id} and ${neighbour} are both placed on "${room.spot}"`);
    taken.set(room.spot, id);
    return [{ id, name: projectName(project), room, liveUrl, githubUrl }];
  });
}

/** Everything that has no place in the room, newest first. */
export function getOtherProjects(projects: readonly Project[]): Project[] {
  return projects.filter(({ room }) => !room).toSorted((a, b) => b.year.localeCompare(a.year));
}

/** Joins names the way people write them: "Go, React and PostgreSQL". */
export function listInWords(items: readonly string[]): string {
  return new Intl.ListFormat("en-GB", { type: "conjunction" }).format(items);
}

/** Orders professional roles without mutating published content. */
export function sortExperience(entries: readonly Experience[]): Experience[] {
  return entries
    .map((entry, index) => {
      const dateRange = normalizeContentText(entry.dateRange);
      const startText = dateRange.split(/\s*[-–—]\s*/u)[0].replace(/^Sept\b/iu, "Sep");
      const start = parse(startText, "MMMM yyyy", new Date(0), { locale: enUS });

      return { entry, index, start: isValid(start) ? start : null, ongoing: /\bPresent$/iu.test(dateRange) };
    })
    .sort((a, b) => {
      if (!a.start) return b.start ? 1 : a.index - b.index;
      if (!b.start) return -1;
      if (a.ongoing !== b.ongoing) return a.ongoing ? -1 : 1;
      return compareDesc(a.start, b.start) || a.index - b.index;
    })
    .map(({ entry }) => entry);
}

/** Writes "Sept 2024 — Present" as "Sept 2024 to now". */
export function formatDateRange(dateRange: string): string {
  return normalizeContentText(dateRange).replace(/\s*[-–—]\s*/u, " to ").replace(/\bPresent$/iu, "now");
}

/** Normalizes extracted PDF text for public prose. */
export function normalizeContentText(value: string): string {
  return value.replace(/(\p{L})-[\t ]*\r?\n[\t ]*(?=\p{L})/gu, "$1").replace(/\s+/gu, " ").trim();
}
