import { expect, test } from "@playwright/test";

test("the sample notification fits a phone with readable text when images are blocked", async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 320, height: 844 });
  await page.goto("/preview/contact-email.html");
  await expect(
    page.getByRole("heading", { name: "You’ve got something to open." }),
  ).toBeVisible();
  await expect(
    page.getByText("Sample notification", { exact: false }),
  ).toBeVisible();
  await expect
    .poll(() =>
      page
        .getByRole("img", { name: "You’ve got something to open." })
        .evaluate((node: HTMLImageElement) => node.naturalWidth),
    )
    .toBeGreaterThan(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
  await page.screenshot({
    path: testInfo.outputPath("email-320.png"),
    fullPage: true,
  });
  await page.route("**/brand/email-mailbox.gif", (route) => route.abort());
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "You’ve got something to open." }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Write back" }),
  ).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
});
