/** Starting points for new entries, and the rules for ids and labels. */
import type { Project, RoomDisplay, RoomProject } from "@/lib/content";
import { ROOM_OBJECT_IDS, ROOM_OBJECTS, ROOM_SPOT_IDS, type RoomObjectId } from "@/lib/world/catalogue";

const FIRST_COLOUR = "#ffc83d";

/** Turns a name into an id that no other entry has. */
export function freshId(name: string, taken: readonly { id: string }[]): string {
  const ids = new Set(taken.map(({ id }) => id));
  const slug =
    name
      .normalize("NFKD")
      .replace(/\p{M}/gu, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "entry";
  if (!ids.has(slug)) return slug;
  let number = 2;
  while (ids.has(`${slug}-${number}`)) number += 1;
  return `${slug}-${number}`;
}

/** Moves label texts to another object's parts, in order, so changing the object keeps the words. */
export function relabel(labels: RoomDisplay["labels"], from: RoomObjectId, to: RoomObjectId): RoomDisplay["labels"] {
  const words = ROOM_OBJECTS[from].map((part) => labels[part] ?? "");
  return Object.fromEntries(ROOM_OBJECTS[to].map((part, index) => [part, words[index] ?? ""]));
}

const roomNeighbours = (projects: readonly Project[], id: string): RoomProject[] =>
  projects.filter((project) => project.place === "room").filter((project) => project.id !== id);

/** Who uses each object and spot, apart from the given project. */
export function occupied(projects: readonly Project[], id: string) {
  const neighbours = roomNeighbours(projects, id);
  return {
    objects: new Map(neighbours.map((project) => [project.room.object, project] as const)),
    spots: new Map(neighbours.map((project) => [project.room.spot, project] as const)),
  };
}

/**
 * Settings for a project that enters the room. It gets its old object and spot back if they are
 * still free, and otherwise the first free ones. Returns null when the room is full.
 */
export function enterRoom(project: Project, projects: readonly Project[]): RoomProject | null {
  const { objects, spots } = occupied(projects, project.id);
  const object = [project.room?.object, ...ROOM_OBJECT_IDS].find((candidate) => candidate && !objects.has(candidate));
  const spot = [project.room?.spot, ...ROOM_SPOT_IDS].find((candidate) => candidate && !spots.has(candidate));
  if (!object || !spot) return null;
  const { room } = project;
  return {
    ...project,
    place: "room",
    room: room
      ? { ...room, object, spot, labels: relabel(room.labels, room.object, object) }
      : { object, spot, colour: FIRST_COLOUR, numbers: [], labels: relabel({}, object, object), clips: [] },
  };
}

/** Moves a project to a spot. If another project stands there, the two change places. */
export function moveToSpot(projects: readonly Project[], id: string, spot: RoomDisplay["spot"]): Project[] {
  const mover = projects.find((project) => project.id === id);
  if (mover?.place !== "room") return [...projects];
  const from = mover.room.spot;
  return projects.map((project) => {
    if (project.place !== "room") return project;
    if (project.id === id) return { ...project, room: { ...project.room, spot } };
    return project.room.spot === spot ? { ...project, room: { ...project.room, spot: from } } : project;
  });
}
