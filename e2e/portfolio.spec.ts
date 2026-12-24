import { expect, test, type Page } from "@playwright/test";
import projectData from "../data/projects.json";
import story from "../data/story.json";
import { ProjectsSchema } from "../lib/content";
import { getListedProjects, getRoomProjects } from "../lib/portfolio";
import { PROJECTS_AT, ROOM_OPENS_AT } from "../lib/world/timeline";

const projects = ProjectsSchema.parse(projectData);
const roomProjects = getRoomProjects(projects);
const otherProjects = getListedProjects(projects);

/** Opens the page and waits for the 3D. Movement is off, so every step shows its end state at once. */
async function openWorld(page: Page): Promise<void> {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator(".world")).toHaveAttribute("data-status", "ready", { timeout: 30_000 });
}

async function goToRoom(page: Page): Promise<void> {
  await page.evaluate((moment) => {
    // Narrow screens move from stop to stop, and the tenth shows the left part of the desk.
    const stop = document.querySelectorAll<HTMLElement>(".world-stop")[9];
    window.scrollTo({ top: stop.offsetParent ? stop.offsetTop : moment * window.innerHeight, behavior: "instant" });
  }, PROJECTS_AT);
  await expect(page.locator('.caption[data-scene="room"]')).toBeVisible();
}

const panel = (page: Page) => page.getByRole("region", { name: "Project", exact: true });
const nameTag = (page: Page, name: string) => page.locator(".world-tag").filter({ hasText: name });

test("the page holds the story, every project and the facts", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(story.word);
  await expect(page.locator(".room-list [data-project]")).toHaveCount(roomProjects.length);
  await expect(page.locator("#more-projects h3")).toHaveCount(otherProjects.length);
  for (const id of ["story", "projects", "experience", "more-projects", "skills", "background", "contact"]) {
    await expect(page.locator(`#${id}`)).toHaveCount(1);
  }
});

test("the page only loads its own fonts", async ({ page, baseURL }) => {
  const fonts: string[] = [];
  page.on("request", (request) => {
    if (request.resourceType() === "font") fonts.push(request.url());
  });
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
  expect(fonts.length).toBeGreaterThan(0);
  expect(fonts.every((url) => url.startsWith(`${baseURL}/_next/static/`))).toBe(true);
});

for (const { width, height } of [
  { width: 1440, height: 900 },
  { width: 768, height: 1024 },
  { width: 844, height: 390 },
  { width: 360, height: 640 },
]) {
  test(`the page works at ${width} by ${height}`, async ({ page }, testInfo) => {
    const problems: string[] = [];
    page.on("pageerror", (error) => problems.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error") problems.push(message.text());
    });
    await page.setViewportSize({ width, height });
    await openWorld(page);
    await page.screenshot({ path: testInfo.outputPath("start.png") });
    await goToRoom(page);
    await page.screenshot({ path: testInfo.outputPath("room.png") });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    expect(problems).toEqual([]);
  });
}

test("a project opens, leads to the next one, and gives the focus back", async ({ page }) => {
  await openWorld(page);
  await goToRoom(page);
  await nameTag(page, "TapNShow").click();
  await expect(panel(page).getByRole("heading", { name: "TapNShow" })).toBeVisible();
  await expect(panel(page).getByRole("button", { name: "Close" })).toBeFocused();
  await expect(panel(page).getByRole("link", { name: "Open the site" })).toBeVisible();
  await expect(page.locator(".world-labels [data-label]").first()).toBeVisible();

  const next = roomProjects[roomProjects.findIndex(({ name }) => name === "TapNShow") + 1];
  await panel(page).getByRole("button", { name: "Open the next one" }).click();
  await expect(panel(page).getByRole("heading", { level: 2 })).toHaveText(next.name);

  await page.keyboard.press("Escape");
  await expect(page.locator(".world")).toHaveAttribute("data-open", "false");
  await expect(nameTag(page, next.name)).toBeFocused();
});

test("the last project shows its object, even from the first moment of the room", async ({ page }) => {
  // Opens every project once, which takes long without a graphics card.
  test.slow();
  await openWorld(page);
  await page.evaluate((moment) => window.scrollTo({ top: moment * window.innerHeight, behavior: "instant" }), ROOM_OPENS_AT + 0.01);
  await nameTag(page, roomProjects[0].name).click();
  for (let i = 1; i < roomProjects.length; i++) await panel(page).getByRole("button", { name: "Open the next one" }).click();
  const last = roomProjects[roomProjects.length - 1];
  await expect(panel(page).getByRole("heading", { level: 2 })).toHaveText(last.name);
  await page.waitForTimeout(800);
  const picture = await page.screenshot({ clip: { x: 60, y: 260, width: 560, height: 380 } });
  // An empty backdrop is one flat colour and compresses to almost nothing.
  expect(picture.length).toBeGreaterThan(6_000);
});

test("scrolling back to the story closes the open project", async ({ page }) => {
  await openWorld(page);
  await goToRoom(page);
  await nameTag(page, "Within").click();
  await expect(page.locator(".world")).toHaveAttribute("data-open", "true");
  await page.evaluate(() => window.scrollTo({ top: 9 * window.innerHeight, behavior: "instant" }));
  await expect(page.locator(".world")).toHaveAttribute("data-open", "false");
});

test("on a phone, the keyboard reaches projects that are out of sight", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openWorld(page);
  await goToRoom(page);
  for (const name of ["Delify", "DrawTopia"]) {
    await nameTag(page, name).focus();
    await expect(nameTag(page, name)).toBeInViewport({ ratio: 1 });
  }
  expect(await page.locator(".world-stage").evaluate((stage) => stage.scrollLeft)).toBe(0);
  await page.keyboard.press("Enter");
  await expect(panel(page).getByRole("heading", { name: "DrawTopia" })).toBeVisible();
});

test("the navigation jumps into the story and to the sections below", async ({ page }) => {
  await openWorld(page);
  const navigation = page.getByRole("navigation", { name: "Main" });
  await navigation.getByRole("link", { name: "Projects" }).click();
  await expect(page.locator('.caption[data-scene="room"]')).toBeVisible();
  await expect(nameTag(page, "QRgen")).toBeInViewport();
  await navigation.getByRole("link", { name: "Contact" }).click();
  await expect(page.locator("#contact h2")).toBeInViewport();
});

test("clips load, start silent, and credit their music", async ({ page }) => {
  await openWorld(page);
  await goToRoom(page);
  await nameTag(page, "Delify").click();
  const clip = panel(page).locator("video").first();
  await expect.poll(() => clip.evaluate((video: HTMLVideoElement) => video.readyState)).toBeGreaterThan(0);
  expect(await clip.evaluate((video: HTMLVideoElement) => video.muted)).toBe(true);
  await expect(panel(page).getByRole("link", { name: "Kevin MacLeod" })).toBeVisible();
  await panel(page).getByRole("button", { name: "Play with sound" }).click();
  await expect(panel(page).getByRole("button", { name: "Turn sound off" })).toBeVisible();
  expect(await clip.evaluate((video: HTMLVideoElement) => video.muted)).toBe(false);

  // Another clip has sound that needs no credit, and it starts silent again.
  await page.keyboard.press("Escape");
  await nameTag(page, "Career hub").click();
  await expect(panel(page).getByRole("heading", { name: "Career hub" })).toBeVisible();
  await expect(panel(page).getByRole("button", { name: "Play with sound" })).toBeVisible();
  await expect(panel(page).getByText("licensed under")).toHaveCount(0);
});

test("a trailer that starts with sound plays it right after the click", async ({ page }) => {
  await openWorld(page);
  await goToRoom(page);
  await nameTag(page, "Yeddin").click();
  await expect(panel(page).getByRole("button", { name: "Play with sound" })).toBeVisible();
  await page.keyboard.press("Escape");

  // Only visitors who asked for less motion have to start it themselves.
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await nameTag(page, "Yeddin").click();
  const clip = panel(page).locator("video");
  const state = () => clip.evaluate(({ muted, paused, currentTime }: HTMLVideoElement) => ({ muted, playing: !paused && currentTime > 0 }));
  await expect.poll(state).toEqual({ muted: false, playing: true });
  await expect(panel(page).getByRole("link", { name: "Download it" })).toBeVisible();
  await panel(page).getByRole("button", { name: "Turn sound off" }).click();
  await expect.poll(state).toEqual({ muted: true, playing: true });
});

test("without 3D, the projects appear as a plain list", async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await page.goto("/");
  await expect(page.locator(".world")).toHaveAttribute("data-status", "unavailable");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.locator(".room-list [data-project]").last()).toBeVisible();
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Projects" }).click();
  await expect(page.locator(".room-list h2")).toBeInViewport();
});

test("without JavaScript, everything can still be read", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.locator(".room-list [data-project]").first()).toBeVisible();
  await expect(page.locator("#experience")).toBeVisible();
  await context.close();
});

test("a missing page explains itself and leads back", async ({ page }) => {
  const response = await page.goto("/not-a-page");
  expect(response?.status()).toBe(404);
  await page.getByRole("link", { name: "Back to the start" }).click();
  await expect(page.locator(".world")).toHaveCount(1);
});

test("contact submits once, disables pending fields, and reports confirmed delivery", async ({ page }) => {
  const gate = Promise.withResolvers<void>();
  let requests = 0;
  await page.route("**/api/contact", async (route) => {
    requests += 1;
    expect(route.request().postDataJSON()).toEqual({ name: "Portfolio reviewer", email: "review@example.com", message: "An engineering opportunity to discuss." });
    await gate.promise;
    await route.fulfill({ json: { success: true, id: "test-message" } });
  });
  await page.goto("/#contact");
  await page.getByLabel("Your name", { exact: true }).fill("Portfolio reviewer");
  await page.getByLabel("Email address", { exact: true }).fill("review@example.com");
  await page.getByLabel("What do you have in mind?", { exact: true }).fill("An engineering opportunity to discuss.");
  await page.getByRole("button", { name: "Send message" }).click();
  try {
    await expect(page.getByRole("button", { name: "Sending" })).toBeDisabled();
    await expect(page.getByLabel("Your name", { exact: true })).toBeDisabled();
  } finally { gate.resolve(); }
  await expect(page.getByRole("status")).toContainText("sent");
  await expect(page.getByLabel("Your name", { exact: true })).toHaveValue("");
  expect(requests).toBe(1);
});

test("contact retains the message after a server error and supports retry", async ({ page }) => {
  let requests = 0;
  await page.route("**/api/contact", (route) => {
    requests += 1;
    return route.fulfill(requests === 1 ? { status: 500, json: { success: false } } : { json: { success: true } });
  });
  await page.goto("/#contact");
  await page.getByLabel("Your name", { exact: true }).fill("Portfolio reviewer");
  await page.getByLabel("Email address", { exact: true }).fill("review@example.com");
  await page.getByLabel("What do you have in mind?", { exact: true }).fill("Keep this message so I can retry.");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.locator("#contact").getByRole("alert")).toContainText("try again");
  await expect(page.getByLabel("What do you have in mind?", { exact: true })).toHaveValue("Keep this message so I can retry.");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByRole("status")).toContainText("sent");
  expect(requests).toBe(2);
});
