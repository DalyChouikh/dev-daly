import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { getContent } from "@/lib/data";
import { getRoomProjects } from "@/lib/portfolio";
import { ROOM_OBJECT_IDS } from "@/lib/world/catalogue";
import { createDeskWalk, DESK_PARTS, partOf } from "@/lib/world/desk";
import { hangNames, layoutLabels, type NameBox, OBJECT_SHARE, type View } from "@/lib/world/labels";
import { createQualityGovernor } from "@/lib/world/quality";
import { between, captionState, drawerAt, easeOutBack, momentAfter, PROJECTS_AT, STOPS, STORY_SCENE_IDS, STORY_SCENES, stepsBefore, TIMELINE_END } from "@/lib/world/timeline";

const PUBLIC = join(import.meta.dir, "../public");

describe("published room", () => {
  const room = getRoomProjects(getContent().projects);

  test.each(room.map((project) => [project.name, project] as const))("%s ships its clips", (_, { room: { clips } }) => {
    for (const { src, poster } of clips) {
      expect(existsSync(join(PUBLIC, src))).toBe(true);
      expect(existsSync(join(PUBLIC, poster))).toBe(true);
    }
  });

  test("offers sound exactly for the clips that have a sound track", () => {
    for (const { src, hasSound } of room.flatMap(({ room: { clips } }) => clips)) {
      expect({ src, hasSound }).toEqual({ src, hasSound: readFileSync(join(PUBLIC, src)).includes("mp4a") });
    }
  });

  test("has a small picture of every object for the admin", () => {
    ROOM_OBJECT_IDS.forEach((id) => expect(existsSync(join(PUBLIC, `media/objects/${id}.webp`))).toBe(true));
  });
});

describe("timeline", () => {
  test("shows one scene's words at a time", () => {
    for (let now = 0; now <= 12.6; now += 0.05) {
      const visible = STORY_SCENE_IDS.filter((id) => captionState(id, now).opacity > 0.5);
      expect(visible.length).toBeLessThanOrEqual(1);
    }
  });

  test("starts with the introduction and never hides the room's words again", () => {
    expect(captionState("intro", 0)).toEqual({ opacity: 1, offset: 0 });
    expect(captionState("room", 50)).toEqual({ opacity: 1, offset: 0 });
    expect(captionState("games", STORY_SCENES.games.from).opacity).toBe(0);
  });

  test("the drawer is closed before the desk and open when its object can be picked", () => {
    expect([drawerAt(10.8), drawerAt(PROJECTS_AT), drawerAt(TIMELINE_END)]).toEqual([
      { pulled: 0, risen: 0 },
      { pulled: 1, risen: 1 },
      { pulled: 1, risen: 1 },
    ]);
    // Nothing comes up through a drawer that is still shut.
    for (let now = 11; now < 12; now += 0.01) if (drawerAt(now).risen > 0) expect(drawerAt(now).pulled).toBeGreaterThan(0.9);
  });

  test("clamps progress and lands exactly on target", () => {
    expect([between(0, 1, 2), between(1.5, 1, 2), between(9, 1, 2)]).toEqual([0, 0.5, 1]);
    expect(easeOutBack(1)).toBe(1);
  });
});

describe("stops for fingers", () => {
  test("every scene has a stop where its words can be read, and the desk is the last one", () => {
    const read = STOPS.map((moment) => STORY_SCENE_IDS.filter((id) => captionState(id, moment).opacity === 1));
    expect(read.every((scenes) => scenes.length === 1)).toBe(true);
    expect(read.flat()).toEqual(STORY_SCENE_IDS);
    expect(STOPS.at(-1)).toBe(PROJECTS_AT);
  });

  test("scrolling and moments translate into each other", () => {
    STOPS.forEach((moment, index) => {
      expect(momentAfter(index, STOPS)).toBeCloseTo(moment);
      expect(stepsBefore(moment, STOPS)).toBeCloseTo(index);
    });
    for (let steps = 0; steps < STOPS.length - 1; steps += 0.17) expect(stepsBefore(momentAfter(steps, STOPS), STOPS)).toBeCloseTo(steps);
    expect([momentAfter(-3, STOPS), momentAfter(99, STOPS)]).toEqual([0, PROJECTS_AT]);
  });

  test("a mouse moves through the timeline freely", () => {
    expect([momentAfter(4.2, null), momentAfter(99, null), stepsBefore(4.2, null)]).toEqual([4.2, TIMELINE_END, 4.2]);
  });

  test("the styles have as many steps as the timeline", () => {
    const steps = [...readFileSync(join(import.meta.dir, "../app/portfolio.css"), "utf-8").matchAll(/--steps: ([\d.]+);/g)].map(([, count]) => Number(count));
    expect(steps).toEqual([TIMELINE_END, STOPS.length - 1, STOPS.length - 1]);
  });
});

describe("walking along the desk", () => {
  const settle = (desk: ReturnType<typeof createDeskWalk>) => {
    for (let i = 0; i < 200; i++) desk.update(1 / 60, false);
    return desk.position;
  };
  /** Pulls and lets go. Both numbers count in screens, the second one per second. */
  const swipe = (desk: ReturnType<typeof createDeskWalk>, screens: number, speed: number) => {
    desk.grab();
    desk.pull(screens);
    desk.release(screens, speed);
    return settle(desk);
  };

  test("starts in the middle and knows which part shows a place", () => {
    const desk = createDeskWalk();
    expect([desk.part, desk.position, desk.moving]).toEqual(["middle", 0, false]);
    expect((["desk-far-left", "tower-top", "drawer-middle", "desk-right-1", "shelf-right-3"] as const).map(partOf)).toEqual(["left", "left", "middle", "right", "right"]);
  });

  test("a swipe turns to the next part, and stops at the ends", () => {
    const desk = createDeskWalk();
    expect([swipe(desk, 0.4, 0), desk.part]).toEqual([1, "right"]);
    expect(swipe(desk, 0.4, 2)).toBe(1);
    expect([swipe(desk, -0.4, 0), swipe(desk, -0.4, 0), swipe(desk, -0.4, 0)]).toEqual([0, -1, -1]);
  });

  test("a short pull goes back, unless it was a quick flick", () => {
    const desk = createDeskWalk();
    expect(swipe(desk, 0.08, 0.1)).toBe(0);
    expect(swipe(desk, 0.08, 1.5)).toBe(1);
    // Flicking back at the last moment means that the visitor changed their mind.
    expect(swipe(desk, 0.08, -1.5)).toBe(1);
  });

  test("the desk stays under the finger, and resists beyond its ends", () => {
    const desk = createDeskWalk();
    desk.grab();
    desk.pull(0.3);
    expect(desk.position).toBeCloseTo(0.4, 1);
    desk.pull(2);
    expect(desk.position).toBeGreaterThan(1);
    expect(desk.position).toBeLessThan(1.6);
    expect(desk.moving).toBe(true);
  });

  test("arrows and the keyboard walk without a finger", () => {
    const desk = createDeskWalk();
    desk.step(-1);
    expect([settle(desk), desk.part]).toEqual([-1, "left"]);
    desk.goTo("right");
    desk.update(1 / 60, true);
    expect([desk.position, desk.moving]).toEqual([1, false]);
    expect(DESK_PARTS).toEqual(["left", "middle", "right"]);
  });
});

describe("names on the desk", () => {
  const name = (id: string, x: number, width: number, y = 100): NameBox => ({ id, x, y, width, height: 28 });
  const NONE: ReadonlyMap<string, number> = new Map();

  test("hang where they belong when there is room", () => {
    expect(hangNames([name("a", 50, 60), name("b", 130, 60)], NONE).size).toBe(0);
  });

  test("a name that would cover its left neighbour hangs lower, and the next one keeps its place", () => {
    const lowered = hangNames([name("c", 170, 80), name("a", 50, 70), name("b", 110, 70)], NONE);
    expect([...lowered.keys()]).toEqual(["b"]);
    expect(lowered.get("b")).toBeGreaterThanOrEqual(28);
  });

  test("a lowered name does not flicker when the room sways a little", () => {
    const tight = [name("a", 50, 60), name("b", 110, 60)];
    const almost = [name("a", 50, 60), name("b", 115, 60)];
    const lowered = hangNames(tight, NONE);
    expect(lowered.has("b")).toBe(true);
    expect(hangNames(almost, lowered).has("b")).toBe(true);
    expect(hangNames(almost, NONE).has("b")).toBe(false);
    expect(hangNames([name("a", 50, 60), name("b", 140, 60)], lowered).has("b")).toBe(false);
  });
});

describe("labels", () => {
  const views: View[] = [
    { width: 1440, height: 900, portrait: false },
    { width: 740, height: 360, portrait: false },
    { width: 360, height: 640, portrait: true },
  ];
  test.each(views)("stay apart and inside the object's area at $width by $height", (view) => {
    const size = { width: 110, height: 34 };
    const boxes = layoutLabels(view, [
      { side: -1, height: 0.7, size },
      { side: -1, height: 0.6, size },
      { side: 1, height: 0.7, size },
      { side: 1, height: 0.65, size },
    ]);
    const right = view.portrait ? view.width : view.width * OBJECT_SHARE;
    boxes.forEach((box, i) => {
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(right);
      expect(box.y + box.height).toBeLessThanOrEqual(view.height);
      boxes.slice(i + 1).forEach((other) => {
        const apart = box.x + box.width <= other.x || other.x + other.width <= box.x || box.y + box.height <= other.y || other.y + other.height <= box.y;
        expect(apart).toBe(true);
      });
    });
  });
});

describe("quality governor", () => {
  const run = (frameTime: (scale: number) => number, frames = 900) => {
    const quality = createQualityGovernor();
    for (let i = 0; i < frames; i++) quality.report(frameTime(quality.scale));
    return quality.scale;
  };
  const onScreen = (milliseconds: number) => Math.ceil(milliseconds / (1000 / 60) - 1e-6) * (1000 / 60);

  test("keeps full sharpness on a fast graphics card", () => {
    expect(run((scale) => onScreen(12 * scale ** 2))).toBe(1);
  });

  test("draws fewer pixels until a slow card keeps up", () => {
    const scale = run((current) => onScreen(4 + 24 * current ** 2));
    expect(scale).toBeLessThan(0.75);
    expect(scale).toBeGreaterThan(0.5);
  });

  test("goes back to a sharp picture when the browser holds the frame rate", () => {
    expect(run(() => 1000 / 30)).toBe(1);
  });

  test("ignores long pauses, such as switching tabs", () => {
    const quality = createQualityGovernor();
    for (let i = 0; i < 200; i++) expect(quality.report(1000)).toBe(false);
    expect(quality.scale).toBe(1);
  });
});
