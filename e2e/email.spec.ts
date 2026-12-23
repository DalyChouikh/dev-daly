import { expect, test } from "@playwright/test";

test("the sample notification fits a phone with readable text when images are blocked", async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 320, height: 844 });
  await page.goto("/preview/contact-email.html");
  await expect(
    page.getByRole("heading", { name: "New contact message" }),
  ).toBeVisible();
  await expect(
    page.getByText("Sample notification", { exact: false }),
  ).toBeVisible();
  await expect
    .poll(() =>
      page
        .getByRole("img", { name: "Daly", exact: true })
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
  await page.route("**/brand/png/**", (route) => route.abort());
  await page.reload();
  await expect(
    page.getByText("Daly Chouikh", { exact: true }).first(),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Reply to message" }),
  ).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
});
