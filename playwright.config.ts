import { defineConfig, devices } from "@playwright/test";
import { CONTENT_FOLDER } from "./e2e/content-folder";

export default defineConfig({
  testDir: "./e2e",
  workers: 1,
  use: {
    baseURL: "http://127.0.0.1:3100",
    ...devices["Desktop Chrome"],
    launchOptions: {
      executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
      // Draws the 3D without a graphics card, so the tests run on any machine.
      args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
    },
  },
  webServer: {
    command: "bun run start --hostname 127.0.0.1 --port 3100",
    url: "http://127.0.0.1:3100",
    reuseExistingServer: false,
    env: {
      ADMIN_PASSWORD: "portfolio-browser-test-password",
      // Publishing writes files here, so no test ever reaches GitHub.
      ADMIN_CONTENT_DIR: CONTENT_FOLDER,
      // Shows the AI help. The tests answer its requests themselves.
      OPENROUTER_API_KEY: "browser-tests-never-call-openrouter",
    },
  },
});
