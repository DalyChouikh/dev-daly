import { expect, type Page, test } from "@playwright/test";
import { PROJECTS_AT } from "../lib/world/timeline";

declare global {
  interface Window {
    /** How loud the page is right now, from 0 to 1. Added by these tests. */
    loudness?: () => number;
  }
}

/** Opens the page with a microphone between its music and the speakers. */
async function openWithMicrophone(page: Page): Promise<string[]> {
  const files: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/media/music/")) files.push(request.url());
  });
  await page.addInitScript(() => {
    type Connect = (this: AudioNode, to: AudioNode | AudioParam, output?: number, input?: number) => AudioNode;
    const connect = AudioNode.prototype.connect as Connect;
    const connectAndListen: Connect = function (to, output, input) {
      if (to === this.context.destination) {
        const microphone = this.context.createAnalyser();
        const samples = new Float32Array(microphone.fftSize);
        connect.call(this, microphone);
        window.loudness = () => {
          microphone.getFloatTimeDomainData(samples);
          return this.context.state === "running" ? Math.hypot(...samples) / Math.sqrt(samples.length) : 0;
        };
      }
      return connect.call(this, to, output, input);
    };
    AudioNode.prototype.connect = connectAndListen as typeof AudioNode.prototype.connect;
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator(".world")).toHaveAttribute("data-status", "ready", { timeout: 30_000 });
  return files;
}

const scrollTo = (page: Page, screens: number) => page.evaluate((top) => window.scrollTo({ top: top * window.innerHeight, behavior: "instant" }), screens);
const loudness = (page: Page) => page.evaluate(() => window.loudness?.() ?? 0);
/** The loudest of several moments, so a pause between two notes does not count as silence. */
async function expectMusic(page: Page, isPlaying: boolean): Promise<void> {
  const loudest = async () => {
    let found = 0;
    for (let i = 0; i < 6; i++) {
      found = Math.max(found, await loudness(page));
      await page.waitForTimeout(60);
    }
    return found;
  };
  if (isPlaying) await expect.poll(loudest).toBeGreaterThan(0.01);
  else await expect.poll(loudest).toBeLessThan(0.002);
}

const musicSwitch = (page: Page) => page.locator(".music-switch");
const nameTag = (page: Page, name: string) => page.locator(".world-tag").filter({ hasText: name });

test("the music waits for a click, stays on for the whole page, and ends at the contact form", async ({ page }) => {
  test.slow();
  const files = await openWithMicrophone(page);
  await scrollTo(page, 1);
  await scrollTo(page, 0);
  expect(files).toEqual([]);

  await page.getByRole("button", { name: "Play with music" }).first().click();
  await expect(musicSwitch(page)).toHaveAccessibleName("Turn music off");
  await expectMusic(page, true);
  await expect.poll(() => files.length).toBe(8);

  await scrollTo(page, PROJECTS_AT);
  await expectMusic(page, true);
  await page.locator("#experience").scrollIntoViewIfNeeded();
  await page.evaluate(() => document.querySelector("#skills")?.scrollIntoView({ behavior: "instant" }));
  await expect(musicSwitch(page)).toBeInViewport();
  await expectMusic(page, true);

  await page.evaluate(() => document.querySelector("#contact")?.scrollIntoView({ behavior: "instant" }));
  await page.waitForTimeout(5_000);
  await expectMusic(page, false);
  await page.evaluate(() => document.querySelector("#skills")?.scrollIntoView({ behavior: "instant" }));
  await expectMusic(page, true);

  await musicSwitch(page).click();
  await expect(musicSwitch(page)).toHaveAccessibleName("Play with music");
  await expectMusic(page, false);
});

test("the red button of the remote turns the music on", async ({ page }) => {
  test.slow();
  await openWithMicrophone(page);
  const canvas = page.locator(".world-canvas");
  const { width, height } = page.viewportSize() ?? { width: 0, height: 0 };
  /** Moves the mouse over the upper part of the remote until it can press something. */
  const findButton = async () => {
    for (let y = height * 0.14; y < height * 0.34; y += 20) {
      for (let x = width * 0.72; x < width * 0.9; x += 20) {
        await page.mouse.move(x, y);
        if ((await canvas.evaluate((element) => element.style.cursor)) === "pointer") return { x, y };
      }
    }
    throw new Error("The remote has no button");
  };
  const { x, y } = await findButton();
  await page.mouse.click(x, y);
  await expect(musicSwitch(page)).toHaveAccessibleName("Turn music off");
  await expectMusic(page, true);
  await page.mouse.click(x, y);
  await expectMusic(page, false);
});

test("the music gives way to a clip's sound and comes back", async ({ page }) => {
  await openWithMicrophone(page);
  await scrollTo(page, PROJECTS_AT);
  await musicSwitch(page).click();
  await expectMusic(page, true);
  await nameTag(page, "Yeddin").click();
  await expectMusic(page, true);
  await page.getByRole("button", { name: "Play with sound" }).click();
  await expectMusic(page, false);
  await page.keyboard.press("Escape");
  await expectMusic(page, true);
});

test("for visitors who turned the music off, no clip starts with sound", async ({ page }) => {
  await openWithMicrophone(page);
  await scrollTo(page, PROJECTS_AT);
  await musicSwitch(page).click();
  await expect(musicSwitch(page)).toHaveAccessibleName("Turn music off");
  await musicSwitch(page).click();
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await nameTag(page, "Yeddin").click();
  const clip = page.locator(".panel video");
  await expect.poll(() => clip.evaluate(({ muted, paused }: HTMLVideoElement) => ({ muted, paused }))).toEqual({ muted: true, paused: false });
});

test("music that does not load says so and can be tried again", async ({ page }) => {
  await openWithMicrophone(page);
  await page.route("**/media/music/*", (route) => route.abort());
  await musicSwitch(page).click();
  await expect(musicSwitch(page)).toHaveAccessibleName("The music did not load. Try again");
  await page.unroute("**/media/music/*");
  await musicSwitch(page).click();
  await expect(musicSwitch(page)).toHaveAccessibleName("Turn music off");
  await expectMusic(page, true);
});
