import { type CDPSession, expect, type Page, test } from "@playwright/test";
import projectData from "../data/projects.json";
import { ProjectsSchema } from "../lib/content";
import { getRoomProjects } from "../lib/portfolio";
import { type DeskPart, partOf } from "../lib/world/desk";
import { STORY_SCENE_IDS } from "../lib/world/timeline";

const SCREEN = { width: 390, height: 745 };
test.use({ viewport: SCREEN, hasTouch: true, isMobile: true });

/** Every scene of the story has one stop, and the desk is the last one. */
const DESK = STORY_SCENE_IDS.length - 1;
const projects = getRoomProjects(ProjectsSchema.parse(projectData));
const namesOn = (part: DeskPart) => projects.filter(({ room }) => partOf(room.spot) === part).map(({ name }) => name);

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
  for (let stop = 1; stop <= DESK; stop++) {
    await swipe(page, finger, { from: MIDDLE, by: UP });
    await expect.poll(() => stopNow(page)).toBe(stop);
    await expect(page.locator(`.caption[data-scene="${STORY_SCENE_IDS[stop]}"]`)).toHaveCSS("opacity", "1");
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

const world = (page: Page) => page.locator(".world");
const nameTag = (page: Page, name: string) => page.locator(".world-tag").filter({ hasText: name });
/** A place on the desk without any name on it. */
const ON_THE_DESK = { x: MIDDLE.x, y: SCREEN.height * 0.4 };
const LEFT = { x: -140 };
const RIGHT = { x: 140 };

async function expectPart(page: Page, part: DeskPart): Promise<void> {
  await expect(world(page)).toHaveAttribute("data-desk", part);
  for (const name of namesOn(part)) {
    await expect(nameTag(page, name)).toBeInViewport({ ratio: 0.99 });
    await expect(nameTag(page, name)).toHaveCSS("opacity", "1");
  }
  expect(await stopNow(page)).toBe(DESK);
}

test("swiping left and right walks along the desk, without moving the page", async ({ page }) => {
  const finger = await openAt(page, DESK);
  await expect(page.getByText("Swipe left or right")).toBeVisible();
  await expectPart(page, "middle");
  await swipe(page, finger, { from: ON_THE_DESK, by: LEFT });
  await expectPart(page, "right");
  await swipe(page, finger, { from: ON_THE_DESK, by: LEFT });
  await expectPart(page, "right");
  await swipe(page, finger, { from: ON_THE_DESK, by: RIGHT });
  await expectPart(page, "middle");
  await swipe(page, finger, { from: ON_THE_DESK, by: RIGHT });
  await expectPart(page, "left");
});

test("a short flick is enough, but a finger that hesitates is not", async ({ page }) => {
  const finger = await openAt(page, DESK);
  await swipe(page, finger, { from: ON_THE_DESK, by: { x: -36 }, time: 70 });
  await expectPart(page, "right");
  await swipe(page, finger, { from: ON_THE_DESK, by: { x: 36 }, time: 300, rest: 300 });
  await page.waitForTimeout(300);
  await expectPart(page, "right");
});

test("a swipe that starts on a name walks on, and only a tap opens the project", async ({ page }) => {
  const finger = await openAt(page, DESK);
  const box = await nameTag(page, "Yeddin").boundingBox();
  if (!box) throw new Error("Yeddin has no name on the desk");
  await swipe(page, finger, { from: { x: box.x + box.width / 2, y: box.y + box.height / 2 }, by: LEFT });
  await expectPart(page, "right");
  await expect(world(page)).toHaveAttribute("data-open", "false");
  await nameTag(page, "QRgen").tap();
  await expect(world(page)).toHaveAttribute("data-open", "true");
});

test("after a swipe, a keyboard still opens a project", async ({ page }) => {
  const finger = await openAt(page, DESK);
  await swipe(page, finger, { from: ON_THE_DESK, by: LEFT });
  await expectPart(page, "right");
  await nameTag(page, "QRgen").evaluate((tag: HTMLElement) => tag.focus());
  await page.keyboard.press("Enter");
  await expect(world(page)).toHaveAttribute("data-open", "true");
});

for (const part of ["left", "middle", "right"] as const) {
  test(`from the ${part} part, up and down leave the desk`, async ({ page }) => {
    const finger = await openAt(page, DESK);
    if (part !== "middle") await swipe(page, finger, { from: ON_THE_DESK, by: part === "left" ? RIGHT : LEFT });
    await expectPart(page, part);
    // People rarely swipe perfectly straight.
    await swipe(page, finger, { from: MIDDLE, by: { x: -60, y: -200 } });
    await expect.poll(() => page.locator(".after-story").evaluate((facts) => Math.round(Math.abs(facts.getBoundingClientRect().top)))).toBeLessThanOrEqual(2);
    await swipe(page, finger, { from: { x: MIDDLE.x, y: 200 }, by: { y: 200 } });
    await expect.poll(() => stopNow(page)).toBe(DESK);
    // The desk waits where the visitor left it.
    await expectPart(page, part);
    await swipe(page, finger, { from: { x: MIDDLE.x, y: 200 }, by: { x: 50, y: 200 } });
    await expect.poll(() => stopNow(page)).toBe(DESK - 1);
  });
}

test("the arrows walk along the desk with a mouse, and so does pulling", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 560, height: 800 }, reducedMotion: "reduce" });
  const page = await context.newPage();
  await openAt(page, DESK);
  await page.getByRole("button", { name: "Further left on the desk" }).click();
  await expectPart(page, "left");
  await expect(page.getByRole("button", { name: "Further left on the desk" })).toBeHidden();
  await page.getByRole("button", { name: "Further right on the desk" }).click();
  await expectPart(page, "middle");
  await page.mouse.move(400, 330);
  await page.mouse.down();
  await page.mouse.move(180, 330, { steps: 6 });
  await page.mouse.up();
  await expectPart(page, "right");
  await expect(world(page)).toHaveAttribute("data-open", "false");
  await context.close();
});

test("an open project closes when a finger moves on from its picture, but not when it reads the details", async ({ page }) => {
  const finger = await openAt(page, DESK);
  await swipe(page, finger, { from: ON_THE_DESK, by: LEFT });
  await expectPart(page, "right");
  await nameTag(page, "QRgen").tap();
  await expect(world(page)).toHaveAttribute("data-open", "true");
  await swipe(page, finger, { from: { x: MIDDLE.x, y: SCREEN.height * 0.85 }, by: UP });
  await expect.poll(() => page.locator(".panel").evaluate((panel) => panel.scrollTop)).toBeGreaterThan(50);
  expect(await stopNow(page)).toBe(DESK);
  await expect(world(page)).toHaveAttribute("data-open", "true");

  await swipe(page, finger, { from: { x: MIDDLE.x, y: 120 }, by: { y: 160 } });
  await expect(world(page)).toHaveAttribute("data-open", "false");
  await expect.poll(() => stopNow(page)).toBe(DESK - 1);
});

test("closing a project shows the part of the desk where it stands", async ({ page }) => {
  await openAt(page, DESK);
  await nameTag(page, "Yeddin").tap();
  await page.getByRole("button", { name: "Open the next one" }).tap();
  await page.getByRole("button", { name: "Close", exact: true }).tap();
  await expect(world(page)).toHaveAttribute("data-open", "false");
  await expectPart(page, "right");
});

test("a phone on its side shows the whole desk at once", async ({ page }) => {
  await page.setViewportSize({ width: 740, height: 360 });
  await openAt(page, DESK);
  for (const { name } of projects) await expect(nameTag(page, name)).toBeInViewport({ ratio: 0.99 });
});
