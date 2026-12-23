import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import projects from "@/data/projects.json";
import story from "@/data/story.json";
import { getRoomProjects } from "@/lib/portfolio";
import { ProjectSchema, StorySchema } from "@/lib/types";
import { ROOM_OBJECTS } from "@/lib/world/catalogue";
import { layoutLabels, OBJECT_SHARE, type View } from "@/lib/world/labels";
import { createQualityGovernor } from "@/lib/world/quality";
import { between, captionState, DESK_WALK, easeOutBack, momentAtDesk, ROOM_OPENS_AT, STORY_SCENE_IDS, STORY_SCENES, TIMELINE_END } from "@/lib/world/timeline";

const PUBLIC = join(import.meta.dir, "../public");

describe("published room", () => {
  const room = getRoomProjects(ProjectSchema.array().parse(projects));

  test.each(room.map((project) => [project.name, project] as const))("%s labels every part of its object and ships its clips", (_, { room: display }) => {
    expect(Object.keys(display.labels).sort()).toEqual([...ROOM_OBJECTS[display.object]].sort());
    for (const { src, poster } of display.clips) {
      expect(existsSync(join(PUBLIC, src))).toBe(true);
      expect(existsSync(join(PUBLIC, poster))).toBe(true);
    }
  });

  test("offers sound exactly for the clips that have a sound track", () => {
    for (const { src, hasSound } of room.flatMap(({ room: { clips } }) => clips)) {
      expect({ src, hasSound }).toEqual({ src, hasSound: readFileSync(join(PUBLIC, src)).includes("mp4a") });
    }
  });

  test("uses each object once", () => {
    expect(new Set(room.map(({ room: { object } }) => object)).size).toBe(room.length);
  });

  test("has words for every scene of the story", () => {
    const { scenes } = StorySchema.parse(story);
    STORY_SCENE_IDS.forEach((id) => expect(`${scenes[id].title}${scenes[id].text}`).not.toBe(""));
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

  test("finds the moment a phone shows each end of the desk", () => {
    expect(momentAtDesk(-DESK_WALK * 2)).toBe(ROOM_OPENS_AT);
    expect(momentAtDesk(0)).toBeCloseTo((ROOM_OPENS_AT + TIMELINE_END) / 2);
    expect(momentAtDesk(DESK_WALK * 2)).toBe(TIMELINE_END);
  });

  test("clamps progress and lands exactly on target", () => {
    expect([between(0, 1, 2), between(1.5, 1, 2), between(9, 1, 2)]).toEqual([0, 0.5, 1]);
    expect(easeOutBack(1)).toBe(1);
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
