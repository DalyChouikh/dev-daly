import { expect, type FrameLocator, type Page, test } from "@playwright/test";
import story from "../data/story.json";
import { SECTION_IDS } from "../lib/content";
import { readPublished, resetContent } from "./content-folder";

const PASSWORD = "portfolio-browser-test-password";

test.beforeEach(resetContent);

async function signIn(page: Page, path = "/admin"): Promise<FrameLocator> {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.request.post("/api/admin/auth", { data: { password: PASSWORD } });
  await page.goto(path);
  await expect(page.locator(".editor h1")).toBeVisible();
  const preview = page.frameLocator(".preview iframe");
  await expect(preview.locator(".world")).toHaveAttribute("data-status", "ready", { timeout: 30_000 });
  return preview;
}

const state = (page: Page) => page.locator(".bar-state");
const dialog = (page: Page) => page.getByRole("dialog");
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

async function publish(page: Page): Promise<void> {
  await button(page, "Publish").click();
  await dialog(page).getByRole("button", { name: "Publish" }).click();
  await expect(dialog(page).getByText("Your changes are live.")).toBeVisible();
  await dialog(page).getByRole("button", { name: "Close" }).click();
  await expect(state(page)).toHaveText("Your changes are live");
}

test("the password opens the page that was asked for, and signing out closes it", async ({ page }) => {
  await page.goto("/admin/story");
  await expect(page).toHaveURL(/\/admin\/login\?from=/);
  await expect(page.locator("form")).toHaveAttribute("method", "post");
  await page.getByLabel("Password").fill("wrong");
  await button(page, "Sign in").click();
  await expect(page.getByText("Invalid password")).toBeVisible();
  await page.getByLabel("Password").fill(PASSWORD);
  await button(page, "Sign in").click();
  await expect(page.getByRole("heading", { name: "Story" })).toBeVisible();
  await expect(page).toHaveURL(/\/admin\/story$/);
  await button(page, "Sign out").click();
  await expect(page).toHaveURL(/\/admin\/login$/);
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin\/login/);
});

for (const from of ["https://elsewhere.test", "//elsewhere.test", "/admin/..//elsewhere.test"]) {
  test(`signing in never leads to ${from}`, async ({ page }) => {
    await page.goto(`/admin/login?from=${encodeURIComponent(from)}`);
    await page.getByLabel("Password").fill(PASSWORD);
    await button(page, "Sign in").click();
    await expect(page).toHaveURL("http://127.0.0.1:3100/admin");
  });
}

test("a change shows in the preview, survives a reload, and is published once", async ({ page }) => {
  const preview = await signIn(page, "/admin/story");
  await expect(button(page, "Publish")).toBeDisabled();
  const lesson = page.getByRole("group", { name: "The Java lesson" });
  await lesson.getByLabel("Title", { exact: true }).fill("So he taught me Java.");
  await expect(preview.locator('.caption[data-scene="lesson"]')).toContainText("So he taught me Java.");
  await expect(preview.locator('.caption[data-scene="lesson"]')).toBeVisible();
  await expect(state(page)).toContainText("Unpublished changes");

  await page.waitForTimeout(700);
  await page.reload();
  await expect(lesson.getByLabel("Title", { exact: true })).toHaveValue("So he taught me Java.");
  await publish(page);
  const published = JSON.parse(readPublished("data/story.json"));
  expect(published.scenes.lesson).toEqual({ ...story.scenes.lesson, title: "So he taught me Java." });
  expect(published.scenes.intro).toEqual(story.scenes.intro);

  await page.reload();
  await expect(lesson.getByLabel("Title", { exact: true })).toHaveValue("So he taught me Java.");
  await expect(state(page)).toHaveText("Everything is published");
});

test("missing words stop publishing and lead to the right place, and changes can be thrown away", async ({ page }) => {
  await signIn(page, "/admin/experience");
  await button(page, "Add a job").click();
  await page.getByLabel("Company", { exact: true }).fill("Acme");
  await page.getByRole("link", { name: "Skills" }).click();
  await button(page, "Publish").click();
  await expect(dialog(page).getByRole("heading", { name: "Not ready yet" })).toBeVisible();
  await expect(dialog(page).getByRole("button", { name: "Publish" })).toBeDisabled();
  await dialog(page).getByRole("link", { name: "Experience" }).click();
  await button(page, "Acme").click();
  await expect(page.getByText("Write something here").first()).toBeVisible();

  await button(page, "Publish").click();
  await dialog(page).getByRole("button", { name: "Throw the changes away" }).click();
  await dialog(page).getByRole("button", { name: "Yes, throw them away" }).click();
  await expect(button(page, "Acme")).toHaveCount(0);
  await expect(state(page)).toHaveText("Everything is published");
});

test("a new project takes a place in the room, with its own video", async ({ page }) => {
  // The room is built again twice, which takes a while without a graphics card.
  test.slow();
  const preview = await signIn(page);
  await page.getByLabel("New project").fill("Made-up project");
  await button(page, "Add project").click();
  await expect(page.getByRole("heading", { name: "Made-up project", level: 1 })).toBeVisible();
  await page.getByLabel("What it is").fill("Hand signs that control a computer.");
  await page.getByLabel("Made with").fill("Python\nOpenCV");
  await page.getByRole("button", { name: /^In the room/ }).click();
  await expect(page.getByText("The room is full.")).toBeVisible();

  await page.getByRole("link", { name: "All projects" }).click();
  await page.locator(".map").getByRole("link", { name: "Within" }).click();
  await page.getByRole("button", { name: /^In the list/ }).click();
  await page.getByRole("link", { name: "All projects" }).click();
  await page.getByRole("link", { name: "Made-up project" }).click();
  await page.getByRole("button", { name: /^In the room/ }).click();
  await expect(button(page, "Task board")).toHaveAttribute("aria-pressed", "true");

  await page.getByLabel("Left", { exact: true }).fill("A camera watches the hand");
  await page.getByLabel("Right", { exact: true }).fill("Signs become clicks");
  await page.getByLabel("Add a video").setInputFiles("public/media/room/tapnshow.mp4");
  await page.getByLabel("What the video shows").fill("A hand sign opening a window");
  await expect(page.getByText("This video has sound")).toBeVisible();
  await expect(preview.locator(".panel").getByRole("heading", { name: "Made-up project" })).toBeVisible();
  await expect.poll(() => preview.locator(".panel video").evaluate((video: HTMLVideoElement) => video.readyState)).toBeGreaterThan(0);

  await publish(page);
  const projects: { name: string; place: string; room?: { spot: string; clips: { src: string; poster: string; width: number; hasSound: boolean }[] } }[] = JSON.parse(readPublished("data/projects.json"));
  const madeUp = projects.find(({ name }) => name === "Made-up project");
  expect(madeUp).toMatchObject({ place: "room", madeWith: ["Python", "OpenCV"], room: { spot: "shelf-right-3", clips: [{ width: 960, hasSound: true }] } });
  expect(projects.find(({ name }) => name === "Within")?.place).toBe("list");
  const [clip] = madeUp?.room?.clips ?? [];
  expect(readPublished(`public${clip.src}`).length).toBeGreaterThan(0);
  expect(readPublished(`public${clip.poster}`).length).toBeGreaterThan(0);
});

test("choosing a taken place makes the two projects change places", async ({ page }) => {
  await signIn(page, "/admin/projects/drawly");
  await page.getByRole("button", { name: "Change places with Delify" }).click();
  await expect(page.getByRole("button", { name: "Change places with Delify" })).toBeVisible();
  await button(page, "Publish").click();
  await expect(dialog(page).getByText("Projects: Delify, Drawly")).toBeVisible();
});

test("the résumé is checked and published", async ({ page }) => {
  await signIn(page, "/admin/contact");
  const input = page.getByLabel("Choose a new PDF");
  await input.setInputFiles({ name: "resume.pdf", mimeType: "application/pdf", buffer: Buffer.from("not a pdf") });
  await expect(page.getByText("This is not a PDF")).toBeVisible();
  await input.setInputFiles({ name: "resume.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.7 new") });
  await expect(page.getByRole("link", { name: "Open the new résumé" })).toBeVisible();
  await publish(page);
  expect(readPublished("public/resume.pdf")).toBe("%PDF-1.7 new");
});

test("a newer version published elsewhere is not lost", async ({ page }) => {
  await signIn(page, "/admin/contact");
  await page.getByLabel("Phone").fill("+216 00 000 000");
  const profile = JSON.parse(readPublished("data/profile.json"));
  const latest = { revision: "local", content: { ...allContent(), profile: { ...profile, location: "Tunis, Tunisia" } } };
  await page.route("**/api/admin/publish", (route) => route.fulfill({ status: 409, json: { error: "changed", latest } }), { times: 1 });
  await button(page, "Publish").click();
  await dialog(page).getByRole("button", { name: "Publish" }).click();
  await expect(dialog(page).getByText("Something newer was published")).toBeVisible();
  await dialog(page).getByRole("button", { name: "Keep editing" }).click();
  await expect(page.getByLabel("Phone")).toHaveValue("+216 00 000 000");
  await button(page, "Use the published version").click();
  await expect(page.getByLabel("Location")).toHaveValue("Tunis, Tunisia");
});

function allContent(): object {
  return Object.fromEntries(SECTION_IDS.map((id) => [id, JSON.parse(readPublished(`data/${id}.json`))]));
}

test("AI suggests other wordings, and only the chosen one is used", async ({ page }) => {
  const requests: { goal: string; earlier: string[] }[] = [];
  await page.route("**/api/admin/write", (route) => {
    requests.push(route.request().postDataJSON());
    return route.fulfill({
      json: { options: [{ text: `Idea ${requests.length}`, unknownNumbers: [] }, { text: "Used by 900 people", unknownNumbers: ["900"] }], note: "Written by gemini-helium, with your own Google key." },
    });
  });
  await signIn(page, "/admin/contact");
  const invitation = page.getByLabel("Invitation", { exact: true });
  const before = await invitation.inputValue();
  await button(page, "Improve Invitation").click();
  await button(page, "Make it shorter").click();
  await expect(page.getByText("Not in your text or your code: 900.")).toBeVisible();
  await expect(invitation).toHaveValue(before);
  await button(page, "Use this").first().click();
  await expect(invitation).toHaveValue("Idea 1");
  await button(page, "Make it shorter").click();
  await expect(page.getByText("Idea 2")).toBeVisible();
  await expect(page.getByText("Written by gemini-helium, with your own Google key.")).toBeVisible();
  expect(requests.map(({ earlier }) => earlier)).toEqual([[], ["Idea 1", "Used by 900 people"]]);
  await button(page, "Put my text back").click();
  await expect(invitation).toHaveValue(before);
});

test("AI writes a project from its code and notes, part by part", async ({ page }) => {
  let answers = 0;
  await page.route("**/api/admin/write", (route) => {
    answers += 1;
    if (answers === 1) return route.fulfill({ status: 502, json: { error: "The limit is reached for now. Try again in a minute." } });
    const label = (text: string) => ({ text, unknownNumbers: [] });
    return route.fulfill({
      json: {
        summaries: [label("A whiteboard for two computers.")],
        madeWith: ["Java", "PostgreSQL"],
        labels: { left: label("You draw here"), right: label("They see it there"), wire: label("Java RMI in between") },
        note: "Written by gemini-helium, with your own Google key.",
      },
    });
  });
  await signIn(page, "/admin/projects/drawly");
  await page.getByText("Write with AI").click();
  await page.getByLabel("What should it know?").fill("I built it for a course.");
  await button(page, "Suggest texts").click();
  await expect(page.getByText("The limit is reached for now.")).toBeVisible();
  await button(page, "Suggest texts").click();
  await page.getByRole("listitem").filter({ hasText: "A whiteboard for two computers." }).getByRole("button", { name: "Use this" }).click();
  await expect(page.getByLabel("What it is", { exact: true })).toHaveValue("A whiteboard for two computers.");
  await button(page, "Use these labels").click();
  await expect(page.getByLabel("Wire", { exact: true })).toHaveValue("Java RMI in between");
  await expect(page.getByLabel("Made with", { exact: true })).not.toHaveValue("Java\nPostgreSQL");
});

test("the preview never sends the contact form", async ({ page }) => {
  let sent = false;
  await page.route("**/api/contact", (route) => {
    sent = true;
    return route.fulfill({ json: { success: true } });
  });
  const preview = await signIn(page, "/admin/contact");
  await preview.getByLabel("Your name").fill("Alex Morgan");
  await preview.getByLabel("Email address").fill("alex@company.test");
  await preview.getByLabel("What do you have in mind?").fill("A message long enough to send");
  await preview.getByRole("button", { name: "Send message" }).click();
  await page.waitForTimeout(500);
  expect(sent).toBe(false);
});

for (const { width, height } of [
  { width: 1440, height: 900 },
  { width: 900, height: 700 },
  { width: 390, height: 844 },
]) {
  test(`every screen fits ${width} by ${height}`, async ({ page }, testInfo) => {
    const problems: string[] = [];
    page.on("pageerror", (error) => problems.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error") problems.push(message.text());
    });
    await page.setViewportSize({ width, height });
    await signIn(page);
    for (const path of ["/admin", "/admin/projects/delify", "/admin/story", "/admin/experience", "/admin/skills", "/admin/background", "/admin/contact"]) {
      await page.goto(path);
      await expect(page.locator(".editor h1")).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
      expect(await page.locator(".editor").evaluate((editor) => editor.scrollWidth - editor.clientWidth)).toBeLessThanOrEqual(0);
      await page.screenshot({ path: testInfo.outputPath(`${path.replaceAll("/", "-")}.png`) });
    }
    if (width < 1160) {
      await button(page, "Preview").click();
      await expect(page.locator(".preview iframe")).toBeInViewport();
      await button(page, "Back to editing").click();
    }
    expect(problems).toEqual([]);
  });
}
