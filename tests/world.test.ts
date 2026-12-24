import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { getContent } from "@/lib/data";
import { getRoomProjects } from "@/lib/portfolio";
import { ROOM_OBJECT_IDS } from "@/lib/world/catalogue";
import { layoutLabels, OBJECT_SHARE, type View } from "@/lib/world/labels";
import { createQualityGovernor } from "@/lib/world/quality";
import {
  between,
  captionState,
  DESK_LEFT_AT,
  DESK_MIDDLE_AT,
  DESK_STOPS,
  deskPartAt,
  drawerAt,
  easeOutBack,
  momentAfter,
  momentAtDesk,
  nextAtDesk,
  PROJECTS_AT,
  STORY_SCENE_IDS,
  STORY_SCENES,
  stepsBefore,
  stopsFor,
  TIMELINE_END,
} from "@/lib/world/timeline";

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

  test("finds the moment a phone shows each part of the desk", () => {
    expect([momentAtDesk(-5.8), momentAtDesk(-2.7)]).toEqual([DESK_LEFT_AT, DESK_LEFT_AT]);
    expect(momentAtDesk(0)).toBe(DESK_MIDDLE_AT);
    expect([momentAtDesk(2.6), momentAtDesk(5.9)]).toEqual([TIMELINE_END, TIMELINE_END]);
    expect(DESK_STOPS.map(deskPartAt)).toEqual(["left", "middle", "right"]);
  });

  test("pulling the desk goes to the next part, and stays at its ends", () => {
    expect([nextAtDesk(DESK_LEFT_AT, 90), nextAtDesk(DESK_MIDDLE_AT, 90), nextAtDesk(TIMELINE_END, 90)]).toEqual([DESK_MIDDLE_AT, TIMELINE_END, TIMELINE_END]);
    expect([nextAtDesk(DESK_LEFT_AT, -90), nextAtDesk(DESK_MIDDLE_AT, -90), nextAtDesk(TIMELINE_END, -90)]).toEqual([DESK_LEFT_AT, DESK_LEFT_AT, DESK_MIDDLE_AT]);
  });

  test("the drawer is closed before the desk and open when its object can be picked", () => {
    const closed = { pulled: 0, risen: 0 };
    const open = { pulled: 1, risen: 1 };
    expect([drawerAt(10.8, false), drawerAt(PROJECTS_AT, false), drawerAt(TIMELINE_END, false)]).toEqual([closed, open, open]);
    expect([drawerAt(DESK_LEFT_AT, true), drawerAt(DESK_MIDDLE_AT, true), drawerAt(TIMELINE_END, true)]).toEqual([closed, open, open]);
    // Nothing comes up through a drawer that is still shut.
    for (let now = 11; now < 12.6; now += 0.01) if (drawerAt(now, false).risen > 0) expect(drawerAt(now, false).pulled).toBeGreaterThan(0.9);
  });

  test("clamps progress and lands exactly on target", () => {
    expect([between(0, 1, 2), between(1.5, 1, 2), between(9, 1, 2)]).toEqual([0, 0.5, 1]);
    expect(easeOutBack(1)).toBe(1);
  });
});

describe("stops for fingers", () => {
  const layouts = [
    ["portrait", stopsFor(true)],
    ["landscape", stopsFor(false)],
  ] as const;

  test.each(layouts)("%s: every scene has a stop where its words can be read", (_, stops) => {
    const read = stops.map((moment) => STORY_SCENE_IDS.filter((id) => captionState(id, moment).opacity === 1));
    expect(read.every((scenes) => scenes.length === 1)).toBe(true);
    expect([...new Set(read.flat())]).toEqual(STORY_SCENE_IDS);
  });

  test.each(layouts)("%s: scrolling and moments translate into each other", (_, stops) => {
    stops.forEach((moment, index) => {
      expect(momentAfter(index, stops)).toBeCloseTo(moment);
      expect(stepsBefore(moment, stops)).toBeCloseTo(index);
    });
    for (let steps = 0; steps < stops.length - 1; steps += 0.17) expect(stepsBefore(momentAfter(steps, stops), stops)).toBeCloseTo(steps);
    expect([momentAfter(-3, stops), momentAfter(99, stops)]).toEqual([0, stops[stops.length - 1]]);
  });

  test("a mouse moves through the timeline freely", () => {
    expect([momentAfter(4.2, null), momentAfter(99, null), stepsBefore(4.2, null)]).toEqual([4.2, TIMELINE_END, 4.2]);
  });

  test("the styles have as many steps as the timeline", () => {
    const steps = [...readFileSync(join(import.meta.dir, "../app/portfolio.css"), "utf-8").matchAll(/--steps: ([\d.]+);/g)].map(([, count]) => Number(count));
    expect(steps).toEqual([TIMELINE_END, stopsFor(false).length - 1, stopsFor(true).length - 1]);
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
