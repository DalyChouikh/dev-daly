/**
 * The story as a timeline. With a mouse, one unit is one screen height of scrolling.
 * Everything that moves asks this file "when", so scenes can be retimed in one place.
 */

/** Moments with words on the screen, in order. The words themselves live in data/story.json. */
export const STORY_SCENES = {
  intro: { from: -1, to: 0.7 },
  remotes: { from: 0.95, to: 2.25 },
  phones: { from: 2.7, to: 3.85 },
  desktops: { from: 4.3, to: 5.45 },
  games: { from: 6, to: 6.85 },
  meeting: { from: 7.2, to: 8 },
  question: { from: 8.02, to: 8.85 },
  lesson: { from: 9, to: 10.2 },
  decision: { from: 10.35, to: 11.05 },
  room: { from: 11.25, to: Number.POSITIVE_INFINITY },
} as const satisfies Record<string, { from: number; to: number }>;

export type StorySceneId = keyof typeof STORY_SCENES;
export const STORY_SCENE_IDS = Object.keys(STORY_SCENES) as [StorySceneId, ...StorySceneId[]];

/** Where the timeline ends, and where the navigation jumps to for the projects. */
export const TIMELINE_END = 12.6;
export const PROJECTS_AT = 11.6;
/** From here on the objects in the room can be opened. */
export const ROOM_OPENS_AT = 11.2;

/** Portrait screens only show a part of the desk, so scrolling walks this far to each side of its middle. */
export const DESK_WALK = 4.3;
/** Portrait screens start at the left part, once everything has landed there, and end at the right part. */
export const DESK_LEFT_AT = 11.65;
export const DESK_MIDDLE_AT = (DESK_LEFT_AT + TIMELINE_END) / 2;
/** Where a swipe can end at the desk on portrait screens, from left to right. */
export const DESK_STOPS = [DESK_LEFT_AT, DESK_MIDDLE_AT, TIMELINE_END] as const;

/** Moments when a scene is finished: everything has arrived and the words can be read. */
const STORY_STOPS = [0, 2, 3.6, 5.2, 6.4, 7.75, 8.5, 10, 10.8] as const;

/**
 * Where a swipe can end on phones and tablets. Every stop is equally far from the last one,
 * however much happens in between, so all swipes feel the same.
 */
export const stopsFor = (portrait: boolean): readonly number[] => [...STORY_STOPS, ...(portrait ? DESK_STOPS : [12])];

/** Background colours of the page at given moments, blended in between. */
export const BACKDROPS: readonly { at: number; colour: string }[] = [
  { at: 0, colour: "#ffc83d" },
  { at: 2.2, colour: "#ffc83d" },
  { at: 2.6, colour: "#ff7a59" },
  { at: 3.8, colour: "#ff7a59" },
  { at: 4.2, colour: "#4fc6b4" },
  { at: 5.4, colour: "#4fc6b4" },
  { at: 5.9, colour: "#24306e" },
];

export const clamp = (value: number, low = 0, high = 1): number => Math.max(low, Math.min(high, value));
export const mix = (from: number, to: number, amount: number): number => from + (to - from) * amount;

/** How far `now` is between two moments, from 0 to 1. */
export const between = (now: number, from: number, to: number): number => clamp((now - from) / (to - from));

/** The stop at the desk that is closest to a moment: 0 is the left part, 1 the middle and 2 the right part. */
const deskStopNear = (moment: number): number => Math.round(clamp((moment - DESK_LEFT_AT) / (TIMELINE_END - DESK_LEFT_AT)) * (DESK_STOPS.length - 1));

/** The part of the desk a portrait screen looks at. */
export const deskPartAt = (moment: number): "left" | "middle" | "right" => (["left", "middle", "right"] as const)[deskStopNear(moment)];

/** The moment a portrait screen shows this place on the desk, given from left (-) to right (+). */
export const momentAtDesk = (x: number): number => DESK_STOPS[deskStopNear(mix(DESK_LEFT_AT, TIMELINE_END, x / DESK_WALK / 2 + 0.5))];

/** The next stop at the desk to the left (-1) or to the right (1), or the same one at its end. */
export const nextAtDesk = (moment: number, direction: number): number => DESK_STOPS[clamp(deskStopNear(moment) + Math.sign(direction), 0, DESK_STOPS.length - 1)];

/**
 * How far the desk's drawer is pulled out, and how far the object inside has come up, both from 0 to 1.
 * On portrait screens this happens while the camera walks to the middle, so nobody misses it.
 */
export function drawerAt(now: number, portrait: boolean): { pulled: number; risen: number } {
  const [from, to] = portrait ? [11.78, 12.08] : [11.2, PROJECTS_AT];
  return { pulled: easeInOut(between(now, from, mix(from, to, 0.6))), risen: between(now, mix(from, to, 0.5), to) };
}

/** The moment after this many steps of scrolling. Without stops, a step is one unit of the timeline. */
export function momentAfter(steps: number, stops: readonly number[] | null): number {
  if (!stops) return clamp(steps, 0, TIMELINE_END);
  const last = clamp(Math.floor(steps), 0, stops.length - 2);
  return mix(stops[last], stops[last + 1], clamp(steps - last));
}

/** How many steps of scrolling lie before a moment. The opposite of `momentAfter`. */
export function stepsBefore(moment: number, stops: readonly number[] | null): number {
  if (!stops) return moment;
  const last = clamp(stops.findLastIndex((stop) => stop <= moment), 0, stops.length - 2);
  return last + between(moment, stops[last], stops[last + 1]);
}

/** Starts and stops gently. */
export const easeInOut = (t: number): number => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

/** Lands with a small overshoot. */
export const easeOutBack = (t: number): number => {
  const overshoot = 1.6;
  return 1 + (overshoot + 1) * (t - 1) ** 3 + overshoot * (t - 1) ** 2;
};

/** Share of the remaining distance to cover this frame, whatever the frame rate. */
export const follow = (speed: number, delta: number): number => 1 - Math.exp(-delta * speed);

/** Opacity and vertical offset of a scene's words. */
export function captionState(id: StorySceneId, now: number): { opacity: number; offset: number } {
  const { from, to } = STORY_SCENES[id];
  const leaving = Number.isFinite(to);
  return {
    opacity: Math.min(between(now, from, from + 0.22), leaving ? 1 - between(now, to - 0.18, to) : 1),
    offset: (1 - between(now, from, from + 0.3)) * 40 - (leaving ? between(now, to - 0.2, to) * 40 : 0),
  };
}
