import { expect, test } from "@playwright/test";
import profile from "../data/profile.json";
import { SITE_URL } from "../lib/site";

test("the page tells search engines its address, its text and who it is about", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", SITE_URL);
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute("content", SITE_URL);
  await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", profile.introduction);
  await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 1 })).toContainText(profile.name);
  const described: { "@graph": { "@type": string }[] } = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent()) ?? "");
  expect(described["@graph"].map((thing) => thing["@type"])).toEqual(["WebSite", "ProfilePage", "Person"]);
});

test("search engines find the sitemap, and keep the admin out of their results", async ({ page, request }) => {
  expect(await (await request.get("/robots.txt")).text()).toContain(`Sitemap: ${SITE_URL}/sitemap.xml`);
  expect(await (await request.get("/sitemap.xml")).text()).toContain(`<loc>${SITE_URL}/</loc>`);
  expect((await request.get("/brand/social-card.png")).ok()).toBe(true);
  await page.goto("/admin/login");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
});

test("search engines get a sharp icon in a format they all read", async ({ page, request }) => {
  await page.goto("/");
  const address = await page.locator('link[rel="icon"][type="image/png"][sizes="192x192"]').getAttribute("href");
  for (const icon of [address ?? "", "/favicon.ico"]) {
    const response = await request.get(icon);
    expect(response.ok()).toBe(true);
    expect(response.headers()["content-type"]).toMatch(/^image\//);
  }
});
