/**
 * What the song plays at every place of the page. Only rules, no sound, so all of it can be tested.
 * The song is "Dar Tek", made for this site: A minor, 120 beats a minute, four chords of one bar each.
 */

/** Seconds. */
export const BEAT = 0.5;
export const BAR = 4 * BEAT;
/** Every loop's file also holds this many seconds from before its start and after its end, because MP3 blurs the edges of a file. */
export const MARGIN = 0.25;
export const MUSIC_FOLDER = "/media/music";

/** Bars per loop. All loops run on one clock and follow the same chords, so they can come and go at any beat. */
export const LOOPS = { melody: 8, bass: 8, beat: 8, chip: 8, roll: 8, band: 16, bigger: 16 } as const;
export type LoopId = keyof typeof LOOPS;
export const LOOP_IDS = Object.keys(LOOPS) as LoopId[];

/** The parts of the story, by the moment they begin at (see lib/world/timeline.ts), and how loud every loop plays. */
const STORY_PARTS = [
  { id: "remotes", from: Number.NEGATIVE_INFINITY, loops: { melody: 1 } },
  { id: "phones", from: 2.4, loops: { melody: 1, bass: 1 } },
  { id: "desktops", from: 4.1, loops: { melody: 1, bass: 1, beat: 1 } },
  { id: "computer", from: 6.05, loops: { chip: 1 } },
  { id: "decision", from: 10.25, loops: { chip: 0.8, roll: 1 } },
  // The projects begin to fall onto the desk.
  { id: "desk", from: 10.97, loops: { band: 0.85 } },
] as const satisfies readonly { id: string; from: number; loops: Partial<Record<LoopId, number>> }[];

type StoryPart = (typeof STORY_PARTS)[number]["id"];
/** The facts are everything between the story and the contact form. */
export type PartId = StoryPart | "facts" | "ending";

const LOUDNESS: Record<PartId, Partial<Record<LoopId, number>>> = {
  ...(Object.fromEntries(STORY_PARTS.map(({ id, loops }) => [id, loops])) as Record<StoryPart, Partial<Record<LoopId, number>>>),
  facts: { band: 1, bigger: 1 },
  ending: {},
};

/** How loud a loop plays in a part, from 0 to 1. */
export const loudnessOf = (loop: LoopId, part: PartId): number => LOUDNESS[part][loop] ?? 0;
export const loopsOf = (part: PartId): LoopId[] => LOOP_IDS.filter((loop) => loudnessOf(loop, part) > 0);

/** The projects have landed. The music, silent since they began to fall, comes back with everything. */
const LANDED_AT = 11.4;
/** Seconds of silence before that. The longest is for visitors who stop scrolling halfway. */
const SILENCE = { shortest: BEAT, longest: 1.2 };

/** Where the visitor is. The tops are measured in screen heights: 0 is the upper edge of the screen, 1 the lower. */
export interface Place {
  /** The moment of the story that the picture shows. */
  moment: number;
  factsTop: number;
  contactTop: number;
}

/** A part is left a little later than it is entered, so resting on a border does not switch back and forth. */
const STORY_SLACK = 0.1;
const FACTS = { enter: 0.55, leave: 0.65 };
const CONTACT = { enter: 0.6, leave: 0.85 };

/** The part that belongs to a place, given the one that plays now. */
export function partAt({ moment, factsTop, contactTop }: Place, current: PartId | null): PartId {
  if (contactTop < (current === "ending" ? CONTACT.leave : CONTACT.enter)) return "ending";
  if (factsTop < (current === "facts" ? FACTS.leave : FACTS.enter)) return "facts";
  return (STORY_PARTS.findLast(({ id, from }) => moment >= (id === current ? from - STORY_SLACK : from)) ?? STORY_PARTS[0]).id;
}

/** Coming down the story, the desk starts with silence. Coming back up from the facts, it does not. */
export const startsWithSilence = (from: PartId, to: PartId): boolean => to === "desk" && from !== "facts" && from !== "ending";

/** Whether the silence before the desk is over. */
export function silenceIsOver({ moment, factsTop }: Place, seconds: number): boolean {
  if (seconds >= SILENCE.longest) return true;
  return seconds >= SILENCE.shortest && (moment >= LANDED_AT || factsTop < FACTS.enter);
}

/** The next beat, bar or other step of a clock that started at `start`, never before `earliest`. */
export const nextStep = (start: number, earliest: number, step: number): number => start + Math.max(0, Math.ceil((earliest - start) / step - 1e-6)) * step;
