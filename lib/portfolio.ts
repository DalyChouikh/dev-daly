import { format, isFuture, isValid, parse } from "date-fns";
import type { Period, Profile, Project, RoomProject } from "@/lib/content";
import { ROOM_SPOT_IDS } from "@/lib/world/catalogue";

/** Projects standing in the 3D room, from left to right. "Open the next one" follows this order. */
export function getRoomProjects(projects: readonly Project[]): RoomProject[] {
  return projects
    .filter((project) => project.place === "room")
    .toSorted((a, b) => ROOM_SPOT_IDS.indexOf(a.room.spot) - ROOM_SPOT_IDS.indexOf(b.room.spot));
}

/** Projects listed below the room, newest first. */
export function getListedProjects(projects: readonly Project[]): Project[] {
  return projects.filter(({ place }) => place === "list").toSorted((a, b) => b.year.localeCompare(a.year));
}

/** What the button to a project's address says. A page with releases on GitHub is where people download it. */
export const nameOfLiveLink = (url: string): string => (/\/releases(\/latest)?\/?$/.test(url) ? "Download it" : "Open the site");

/** Joins names the way people write them: "Go, React and PostgreSQL". */
export function listInWords(items: readonly string[]): string {
  return new Intl.ListFormat("en-GB", { type: "conjunction" }).format(items);
}

/** Current work first, then the newest. */
export function newestFirst<Entry extends Period>(entries: readonly Entry[]): Entry[] {
  return entries.toSorted((a, b) => Number(b.end === null) - Number(a.end === null) || b.start.localeCompare(a.start));
}

const hasMonth = (date: string) => date.includes("-");
const toDate = (date: string) => parse(date, hasMonth(date) ? "yyyy-MM" : "yyyy", new Date(0));
/** Unfinished dates, which the admin's preview can show for a moment, stay as they were typed. */
const inWords = (date: string) => (hasMonth(date) && isValid(toDate(date)) ? format(toDate(date), "MMMM yyyy") : date);

/** Writes a period the way people say it: "July to August 2026", "September 2024 to now". */
export function formatPeriod({ start, end }: Period): string {
  if (end === null) return `${inWords(start)} to now`;
  if (start === end) return inWords(end);
  const sameYear = hasMonth(start) && hasMonth(end) && start.slice(0, 4) === end.slice(0, 4);
  const from = sameYear ? inWords(start).split(" ")[0] : inWords(start);
  return `${from} to ${inWords(end)}${isFuture(toDate(end)) ? " (expected)" : ""}`;
}

/** Writes a text the way it stands inside a sentence: "Intermediate (B1)" becomes "intermediate (B1)". */
export const insideSentence = (text: string): string => text.replace(/\b[A-Z][a-z]+/gu, (word) => word.toLowerCase());

/** One line about who this is: "Daly Chouikh, Software and AI engineer in Monastir, Tunisia". */
export function signatureOf({ displayName, title, location }: Pick<Profile, "displayName" | "title" | "location">): string {
  const job = title.replace("&", "and").replace(/ [A-Z][a-z]+/gu, (word) => word.toLowerCase());
  return `${displayName}, ${job} in ${location}`;
}
