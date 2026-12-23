import type { Metadata } from "next";
import { Portfolio } from "@/components/Portfolio";
import { getContent } from "@/lib/data";
import { describeForSearch } from "@/lib/structured-data";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
  // Proves to Google Search Console that the site is Daly's. Removing it ends the access.
  verification: { google: "FiidvxXsYug0Sjuwy0EfI8eZXsqh-TZASFHpCXfKZ18" },
};

/** Everything except the 3D is rendered on the server. */
export default function HomePage() {
  const content = getContent();
  return (
    <>
      {/* "<" is escaped, so no text in the content can close the script. */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(describeForSearch(content)).replace(/</g, "\\u003c") }} />
      <Portfolio content={content} />
    </>
  );
}
