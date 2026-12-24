/**
 * Portrait screens show the desk in three parts, side by side. This moves the view between them.
 * Up and down belongs to the page, so none of it depends on the scroll position.
 */
import { ROOM_SPOTS, type RoomSpotId } from "./catalogue";
import { clamp, follow } from "./timeline";

/** The parts of the desk, from left to right. */
export const DESK_PARTS = ["left", "middle", "right"] as const;
export type DeskPart = (typeof DESK_PARTS)[number];

/** The middles of two neighbouring parts are this far apart, in the room's own units. */
export const DESK_WALK = 4.3;
/** Width of the objects on one part. The camera steps back until they fit on a narrow screen. */
export const PART_WIDTH = 5.7;

/** A finger that has pulled this share of the screen turns to the next part. */
const LONG_PULL = 0.11;
/** So does a quick one, in screens per second, even if it was short. */
const QUICK_PULL = 0.45;
const SHORTEST_PULL = 0.03;
/** The view follows this much of a pull beyond the ends of the desk. */
const RESISTANCE = 0.28;
const SETTLED = 0.0005;

/** The part that shows a place in the room. */
export const partOf = (spot: RoomSpotId): DeskPart => DESK_PARTS[Math.round(clamp(ROOM_SPOTS[spot].position[0] / DESK_WALK, -1, 1)) + 1];

export interface DeskWalk {
  /** Where the view is: -1 is the left part, 0 the middle and 1 the right part. */
  readonly position: number;
  /** The part the view shows, or is on its way to. */
  readonly part: DeskPart;
  readonly moving: boolean;
  goTo: (part: DeskPart) => void;
  /** One part to the left (-1) or to the right (1), as far as there is one. */
  step: (direction: -1 | 1) => void;
  /** A finger takes hold of the desk. */
  grab: () => void;
  /** How far the finger has pulled the view to the right, in screens. */
  pull: (screens: number) => void;
  /** The finger lets go. `speed` is in screens per second. Without a pull that is long or quick enough, the view goes back. */
  release: (screens: number, speed: number) => void;
  update: (delta: number, instantly: boolean) => void;
}

/** It starts in the middle, where the camera comes out of the computer. */
export function createDeskWalk(): DeskWalk {
  let position = 0;
  let target = 0;
  /** Where the view was when a finger took hold of it. */
  let held: number | null = null;
  const ends = (place: number) => clamp(place, -1, 1);

  return {
    get position() {
      return position;
    },
    get part() {
      return DESK_PARTS[(held === null ? target : Math.round(ends(position))) + 1];
    },
    get moving() {
      return held !== null || Math.abs(target - position) > SETTLED;
    },
    goTo(part) {
      held = null;
      target = DESK_PARTS.indexOf(part) - 1;
    },
    step(direction) {
      held = null;
      target = ends(target + direction);
    },
    grab() {
      held = position;
    },
    pull(screens) {
      if (held === null) return;
      // The desk stays under the finger: a screen is a little wider than the way from one part to the next.
      const place = held + (screens * PART_WIDTH) / DESK_WALK;
      position = ends(place) + (place - ends(place)) * RESISTANCE;
    },
    release(screens, speed) {
      if (held === null) return;
      held = null;
      const quick = Math.abs(speed) > QUICK_PULL && Math.abs(screens) > SHORTEST_PULL && Math.sign(speed) === Math.sign(screens);
      if (quick || Math.abs(screens) > LONG_PULL) target = ends(target + Math.sign(screens));
    },
    update(delta, instantly) {
      if (held !== null) return;
      position = instantly || Math.abs(target - position) < SETTLED ? target : position + (target - position) * follow(9, delta);
    },
  };
}
