import { type CDPSession, expect, type Page, test } from "@playwright/test";
import projectData from "../data/projects.json";
import { ProjectsSchema } from "../lib/content";
import { getRoomProjects } from "../lib/portfolio";
import { ROOM_SPOTS } from "../lib/world/catalogue";
import { DESK_STOPS, deskPartAt, momentAtDesk, STORY_SCENE_IDS } from "../lib/world/timeline";

const SCREEN = { width: 390, height: 745 };
test.use({ viewport: SCREEN, hasTouch: true, isMobile: true });

/** The stops of the desk come after one stop for each scene of the story. */
const DESK_LEFT = STORY_SCENE_IDS.length - 1;
const DESK_MIDDLE = DESK_LEFT + 1;
const DESK_RIGHT = DESK_LEFT + 2;
const projects = getRoomProjects(ProjectsSchema.parse(projectData));
const PARTS = DESK_STOPS.map((stop) => projects.filter(({ room }) => momentAtDesk(ROOM_SPOTS[room.spot].position[0]) === stop).map(({ name }) => name));

interface Swipe {
  from: { x: number; y: number };
  by: { x?: number; y?: number };
  /** Milliseconds from touching to letting go. */
  time?: number;
  /** Milliseconds the finger rests before it lets go, which takes the momentum away. */
  rest?: number;
}

/** Moves a finger over the screen. The browser turns it into scrolling, with its own momentum. */
async function swipe(page: Page, finger: CDPSession, { from, by, time = 150, rest = 0 }: Swipe): Promise<void> {
  const start = Date.now();
  const steps = 10;
  const send = async (type: "touchStart" | "touchMove" | "touchEnd", after: number, share: number) => {
    await page.waitForTimeout(Math.max(0, start + after - Date.now()));
    const touchPoints = type === "touchEnd" ? [] : [{ x: from.x + (by.x ?? 0) * share, y: from.y + (by.y ?? 0) * share }];
    await finger.send("Input.dispatchTouchEvent", { type, touchPoints, timestamp: (start + after) / 1000 });
  };
  await send("touchStart", 0, 0);
  for (let i = 1; i <= steps; i++) await send("touchMove", (time * i) / steps, i / steps);
  await send("touchEnd", time + rest + 4, 1);
}

const MIDDLE = { x: SCREEN.width / 2, y: SCREEN.height * 0.6 };
const UP = { y: -200 };

/** Which stop the page rests at. Between two stops it is not a whole number. */
const stopNow = (page: Page) =>
  page.evaluate(() => {
    const [first, second] = document.querySelectorAll<HTMLElement>(".world-stop");
    return Number((window.scrollY / (second.offsetTop - first.offsetTop)).toFixed(1));
  });

async function openAt(page: Page, stop: number): Promise<CDPSession> {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator(".world")).toHaveAttribute("data-status", "ready", { timeout: 30_000 });
  await page.evaluate((index) => window.scrollTo({ top: document.querySelectorAll<HTMLElement>(".world-stop")[index].offsetTop, behavior: "instant" }), stop);
  await expect.poll(() => stopNow(page)).toBe(stop);
  return page.context().newCDPSession(page);
}

test("every swipe ends on the next finished scene, and then the page scrolls freely", async ({ page }) => {
  test.slow();
  const finger = await openAt(page, 0);
  for (let stop = 1; stop <= DESK_RIGHT; stop++) {
    await swipe(page, finger, { from: MIDDLE, by: UP });
    await expect.poll(() => stopNow(page)).toBe(stop);
    const scene = STORY_SCENE_IDS[Math.min(stop, STORY_SCENE_IDS.length - 1)];
    await expect(page.locator(`.caption[data-scene="${scene}"]`)).toHaveCSS("opacity", "1");
  }
  const facts = page.locator(".after-story");
  /** How far the facts have been scrolled. */
  const top = () => facts.evaluate((element) => Math.round(Math.abs(element.getBoundingClientRect().top)));
  await swipe(page, finger, { from: MIDDLE, by: UP });
  await expect.poll(top).toBeLessThanOrEqual(2);
  await swipe(page, finger, { from: MIDDLE, by: { y: -130 }, time: 500, rest: 200 });
  await expect.poll(top).toBeGreaterThan(60);
  await page.waitForTimeout(600);
  expect(await top()).toBeLessThan(200);
});

test("a slow finger reaches the next scene, or falls back to the last one", async ({ page }) => {
  const finger = await openAt(page, 3);
  await swipe(page, finger, { from: MIDDLE, by: { y: -SCREEN.height * 0.4 }, time: 600, rest: 250 });
  await expect.poll(() => stopNow(page)).toBe(4);
  await swipe(page, finger, { from: MIDDLE, by: { y: -SCREEN.height * 0.1 }, time: 600, rest: 250 });
  await expect.poll(() => stopNow(page)).toBe(4);
  await swipe(page, finger, { from: { x: MIDDLE.x, y: 200 }, by: { y: 200 } });
  await expect.poll(() => stopNow(page)).toBe(3);
});

test("the desk shows every project in three parts, and a finger can pull it sideways", async ({ page }) => {
  const finger = await openAt(page, DESK_LEFT);
  const desk = { x: MIDDLE.x, y: SCREEN.height * 0.4 };
  const readNames = async (part: number) => {
    await expect.poll(() => stopNow(page)).toBe(DESK_LEFT + part);
    await expect(page.locator(".world")).toHaveAttribute("data-desk", deskPartAt(DESK_STOPS[part]));
    for (const name of PARTS[part]) {
      const tag = page.locator(".world-tag").filter({ hasText: name });
      await expect(tag).toBeInViewport({ ratio: 0.99 });
      await expect(tag).toHaveCSS("opacity", "1");
    }
    const more = PARTS.slice(part + 1).flat().length;
    await expect(page.locator(".caption-hint p:visible")).toHaveText(more > 0 ? `Swipe for ${more} more.` : "Scroll for more.");
  };
  await readNames(0);
  await swipe(page, finger, { from: { ...desk, x: 280 }, by: { x: -140 } });
  await readNames(1);
  await swipe(page, finger, { from: { ...desk, x: 280 }, by: { x: -140 } });
  await readNames(2);
  await swipe(page, finger, { from: { ...desk, x: 120 }, by: { x: 140 } });
  await readNames(1);

  // A finger that hardly moves stays where it is.
  await swipe(page, finger, { from: { ...desk, x: 200 }, by: { x: -20 } });
  await page.waitForTimeout(400);
  expect(await stopNow(page)).toBe(DESK_MIDDLE);
});

test("an open project closes when a finger moves on from its picture, but not when it reads the details", async ({ page }) => {
  const finger = await openAt(page, DESK_RIGHT);
  const world = page.locator(".world");
  await page.locator(".world-tag").filter({ hasText: "QRgen" }).tap();
  await expect(world).toHaveAttribute("data-open", "true");
  await swipe(page, finger, { from: { x: MIDDLE.x, y: SCREEN.height * 0.85 }, by: UP });
  await expect.poll(() => page.locator(".panel").evaluate((panel) => panel.scrollTop)).toBeGreaterThan(50);
  expect(await stopNow(page)).toBe(DESK_RIGHT);
  await expect(world).toHaveAttribute("data-open", "true");

  await swipe(page, finger, { from: { x: MIDDLE.x, y: 120 }, by: { y: 160 } });
  await expect(world).toHaveAttribute("data-open", "false");
  await expect.poll(() => stopNow(page)).toBe(DESK_MIDDLE);
});

test("a phone on its side has one stop for the whole desk", async ({ page }) => {
  await page.setViewportSize({ width: 740, height: 360 });
  await openAt(page, DESK_LEFT);
  await expect(page.locator(".world-stop:visible")).toHaveCount(DESK_LEFT + 1);
  for (const { name } of projects) await expect(page.locator(".world-tag").filter({ hasText: name })).toBeInViewport({ ratio: 0.99 });
});
