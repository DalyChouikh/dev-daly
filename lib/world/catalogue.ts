/**
 * What the room can hold. This file has no 3D code, so content validation, tests
 * and the admin can use it without loading three.js.
 */

/** Three numbers: x (right), y (up), z (towards the viewer). */
export type Vec3 = readonly [number, number, number];

/** Every object the room can draw, with the parts that can carry a label once it opens. */
export const ROOM_OBJECTS = {
  boombox: ["case", "board", "tape", "buttons"],
  easel: ["left", "right", "wire"],
  hand: ["points", "camera", "cursor", "quilt"],
  hat: ["left", "middle", "right"],
  lantern: ["top", "right", "left"],
  mailbox: ["first", "last", "door"],
  "pencil-cup": ["left", "right"],
  phone: ["screen", "envelope", "storage", "calendar"],
  printer: ["website", "terminal", "gear"],
  rolodex: ["card", "tab", "envelope", "knob"],
  scissors: ["long", "short", "code"],
  "task-board": ["left", "right"],
} as const satisfies Record<string, readonly string[]>;

export type RoomObjectId = keyof typeof ROOM_OBJECTS;
export const ROOM_OBJECT_IDS = Object.keys(ROOM_OBJECTS) as [RoomObjectId, ...RoomObjectId[]];

export interface Spot {
  position: Vec3;
  /** Turn around the vertical axis, in radians. */
  turn: number;
  /** Where the name tag hangs. */
  tag: Vec3;
  /** Lies in the desk's middle drawer, which opens for it. */
  inDrawer?: boolean;
}

/** Places in the room, from left to right. Each one holds a single project. */
export const ROOM_SPOTS = {
  "desk-far-left": { position: [-5.78, 0, 0.1], turn: 0.12, tag: [-5.7, -0.42, 1.6] },
  "shelf-left-1": { position: [-5.35, 2.42, -0.75], turn: 0.12, tag: [-5.45, 2.35, -0.45] },
  "shelf-left-2": { position: [-3.95, 2.42, -0.7], turn: 0.2, tag: [-3.86, 2.35, -0.45] },
  "desk-left": { position: [-4.02, 0, 0.8], turn: 0.2, tag: [-3.98, -0.42, 1.6] },
  "tower-top": { position: [-2.68, 3.24, -0.3], turn: 0, tag: [-2.68, 3.02, 1.2] },
  "drawer-middle": { position: [0, -0.86, 1.9], turn: 0, tag: [0, -0.46, 2.6], inDrawer: true },
  "shelf-right-1": { position: [2.95, 2.42, -0.75], turn: -0.1, tag: [2.95, 2.35, -0.45] },
  "desk-right-1": { position: [2.65, 0, 0.3], turn: -0.12, tag: [2.65, -0.42, 1.6] },
  "shelf-right-2": { position: [4.4, 2.42, -0.7], turn: -0.15, tag: [4.4, 1.99, -0.45] },
  "desk-right-2": { position: [4.15, 0, 0.2], turn: -0.15, tag: [4.15, -0.42, 1.6] },
  "shelf-right-3": { position: [5.85, 2.42, -0.7], turn: -0.2, tag: [5.85, 2.35, -0.45] },
  "desk-right-3": { position: [5.75, 0, 0.1], turn: -0.2, tag: [5.75, -0.42, 1.6] },
} as const satisfies Record<string, Spot>;

export type RoomSpotId = keyof typeof ROOM_SPOTS;
/** Whether an object at this place comes out of the desk's drawer. */
export function isInDrawer(id: RoomSpotId): boolean {
  const { inDrawer = false }: Spot = ROOM_SPOTS[id];
  return inDrawer;
}
export const ROOM_SPOT_IDS = Object.keys(ROOM_SPOTS) as [RoomSpotId, ...RoomSpotId[]];
