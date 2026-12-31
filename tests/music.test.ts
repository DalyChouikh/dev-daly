import { describe, expect, test } from "bun:test";
import { statSync } from "node:fs";
import { join } from "node:path";
import { BAR, BEAT, LOOP_IDS, loopsOf, loudnessOf, MUSIC_FOLDER, nextStep, type PartId, partAt, type Place, silenceIsOver, startsWithSilence } from "@/lib/music/score";
import { STOPS, TIMELINE_END } from "@/lib/world/timeline";

const inStory = (moment: number): Place => ({ moment, factsTop: 5, contactTop: 9 });
const atFacts = (factsTop: number, contactTop = 9): Place => ({ moment: TIMELINE_END, factsTop, contactTop });
const PARTS: PartId[] = ["remotes", "phones", "desktops", "computer", "decision", "desk", "facts", "ending"];

/** Walks through places and returns every part that began. */
function partsAlong(places: readonly Place[]): PartId[] {
  const heard: PartId[] = [];
  let current: PartId | null = null;
  for (const place of places) {
    const next = partAt(place, current);
    if (next !== current) heard.push(next);
    current = next;
  }
  return heard;
}

describe("score", () => {
  test("every place where a swipe ends has the right part", () => {
    expect(STOPS.map((moment) => partAt(inStory(moment), null))).toEqual([
      "remotes", "remotes", "phones", "desktops", "computer", "computer", "computer", "computer", "decision", "desk",
    ]);
  });

  test("a visit from the top to the bottom hears every part once, in order", () => {
    const story = Array.from({ length: 1261 }, (_, i) => inStory(i / 100));
    const facts = Array.from({ length: 900 }, (_, i) => atFacts(1 - i / 100, 8 - i / 100));
    expect(partsAlong([...story, ...facts])).toEqual(PARTS);
    expect(partsAlong([...story, ...facts].reverse())).toEqual(PARTS.toReversed());
  });

  test("resting on a border does not switch back and forth", () => {
    const shaking = Array.from({ length: 40 }, (_, i) => (i % 2 ? 0.02 : -0.02));
    expect(partsAlong(shaking.map((by) => inStory(6.05 + by)))).toEqual(["desktops", "computer"]);
    expect(partsAlong(shaking.map((by) => atFacts(0.55 + by)))).toEqual(["facts"]);
    expect(partsAlong(shaking.map((by) => atFacts(-3, 0.6 + by)))).toEqual(["ending"]);
  });

  test("only the way down to the desk goes through silence", () => {
    expect(PARTS.filter((from) => startsWithSilence(from, "desk"))).toEqual(["remotes", "phones", "desktops", "computer", "decision", "desk"]);
    expect(startsWithSilence("desk", "facts")).toBe(false);
    expect(startsWithSilence("desk", "decision")).toBe(false);
  });

  test("the silence lasts until the projects have landed, but never too short or too long", () => {
    expect([silenceIsOver(inStory(12), 0.2), silenceIsOver(inStory(12), 0.6)]).toEqual([false, true]);
    expect([silenceIsOver(inStory(11.1), 0.6), silenceIsOver(inStory(11.1), 1.3)]).toEqual([false, true]);
    expect(silenceIsOver(atFacts(0.2), 0.6)).toBe(true);
  });

  test("every part but the end has loops, and none is louder than its file", () => {
    expect(PARTS.filter((part) => loopsOf(part).length === 0)).toEqual(["ending"]);
    for (const part of PARTS) for (const loop of LOOP_IDS) expect(loudnessOf(loop, part)).toBeLessThanOrEqual(1);
  });

  test("finds the next beat and the next bar", () => {
    expect(nextStep(10, 11.3, BEAT)).toBeCloseTo(11.5);
    expect(nextStep(10, 11.5, BEAT)).toBeCloseTo(11.5);
    expect(nextStep(10, 12.1, BAR)).toBeCloseTo(14);
    expect(nextStep(10, 4, BAR)).toBe(10);
  });
});

test("ships a file for every loop and the ending, small enough for a phone", () => {
  const sizes = [...LOOP_IDS, "ending"].map((name) => statSync(join(import.meta.dir, "../public", MUSIC_FOLDER, `${name}.mp3`)).size);
  expect(Math.min(...sizes)).toBeGreaterThan(10_000);
  expect(sizes.reduce((total, size) => total + size, 0)).toBeLessThan(2_200_000);
});
