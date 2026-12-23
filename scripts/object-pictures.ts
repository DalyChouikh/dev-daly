/** Draws the small pictures the admin shows for each object of the room. Run it after adding or changing an object. */
import { mkdir } from "node:fs/promises";
import { chromium } from "@playwright/test";
import { ROOM_OBJECT_IDS } from "@/lib/world/catalogue";

const FOLDER = "public/media/objects";
const QUALITY = 0.85;

const build = await Bun.build({ entrypoints: ["scripts/object-pictures.browser.ts"], target: "browser" });
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});
const page = await browser.newPage();
await page.addScriptTag({ content: await build.outputs[0].text(), type: "module" });
await page.waitForSelector(`#${ROOM_OBJECT_IDS[ROOM_OBJECT_IDS.length - 1]}`, { state: "attached" });
await mkdir(FOLDER, { recursive: true });
for (const id of ROOM_OBJECT_IDS) {
  const picture = await page.locator(`#${id}`).evaluate((canvas: HTMLCanvasElement, quality) => canvas.toDataURL("image/webp", quality), QUALITY);
  await Bun.write(`${FOLDER}/${id}.webp`, Buffer.from(picture.split(",")[1], "base64"));
}
await browser.close();
