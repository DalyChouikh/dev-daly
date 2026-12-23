import { describe, expect, test } from "bun:test";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import { getContent } from "@/lib/data";
import { SITE_URL } from "@/lib/site";
import { describeForSearch } from "@/lib/structured-data";

const content = getContent();
const written = JSON.stringify(describeForSearch(content));

describe("what search engines get", () => {
  test("names one address everywhere", () => {
    expect(new URL(SITE_URL).origin).toBe(SITE_URL);
    expect(sitemap().map(({ url }) => url)).toEqual([`${SITE_URL}/`]);
    expect(robots().sitemap).toBe(`${SITE_URL}/sitemap.xml`);
    expect(robots().rules).not.toMatchObject({ disallow: "/" });
  });

  test("says who the page is about, with both names and the profiles that belong to it", () => {
    const { name, displayName, linkedin, github } = content.profile;
    const person = describeForSearch(content)["@graph"].find((thing) => thing["@type"] === "Person");
    expect(person).toMatchObject({ name, alternateName: displayName, sameAs: [linkedin, github], address: { addressLocality: "Monastir", addressCountry: "Tunisia" } });
  });

  test("leaves the email address and phone number out, so robots cannot collect them here", () => {
    expect(written).not.toContain(content.profile.email);
    expect(written).not.toContain(content.profile.phone);
  });

  test("has a description that fits in a search result", () => {
    expect(content.profile.introduction.length).toBeLessThanOrEqual(160);
  });
});
