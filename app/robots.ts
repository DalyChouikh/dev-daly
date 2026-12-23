import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

/** The admin is not listed here: its pages carry "noindex", which only works if search engines may read them. */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/", disallow: "/api/" }, sitemap: `${SITE_URL}/sitemap.xml` };
}
