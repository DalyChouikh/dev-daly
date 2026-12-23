import type { Content } from "@/lib/content";
import { SITE_URL } from "@/lib/site";

const HOME = `${SITE_URL}/`;
const PERSON = `${HOME}#person`;
const WEBSITE = `${HOME}#website`;

/**
 * Tells search engines who this page is about, in the schema.org vocabulary.
 * Everything in it also stands on the page, and changes with it.
 */
export function describeForSearch({ profile, education, skills, certifications, languages }: Content) {
  const { name, displayName, title, introduction, location, linkedin, github } = profile;
  const [city, country] = location.split(", ");
  return {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "WebSite", "@id": WEBSITE, url: HOME, name: displayName, alternateName: [name, new URL(HOME).hostname.replace("www.", "")], inLanguage: "en" },
      { "@type": "ProfilePage", "@id": `${HOME}#page`, url: HOME, name: `${name} | ${title}`, description: introduction, isPartOf: { "@id": WEBSITE }, mainEntity: { "@id": PERSON } },
      {
        "@type": "Person",
        "@id": PERSON,
        url: HOME,
        name,
        alternateName: displayName,
        jobTitle: title,
        description: introduction,
        address: { "@type": "PostalAddress", addressLocality: city, addressCountry: country },
        alumniOf: [...new Set(education.map(({ institution }) => institution))].map((school) => ({ "@type": "CollegeOrUniversity", name: school })),
        hasCredential: certifications.map((certificate) => ({ "@type": "EducationalOccupationalCredential", name: certificate.name, url: certificate.url })),
        knowsAbout: skills.flatMap(({ items }) => items),
        knowsLanguage: languages.map((language) => language.name),
        sameAs: [linkedin, github],
      },
    ],
  };
}
