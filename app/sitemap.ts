import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

/** Every publish builds the site again, so the build is when the page last changed. */
export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: `${SITE_URL}/`, lastModified: new Date() }];
}
