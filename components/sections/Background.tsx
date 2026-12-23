import type { Certification, Community, Education, Language } from "@/lib/content";
import { formatPeriod, insideSentence, listInWords, newestFirst } from "@/lib/portfolio";

interface BackgroundProps {
  heading: string;
  education: readonly Education[];
  community: readonly Community[];
  certifications: readonly Certification[];
  languages: readonly Language[];
}

/** School, community work, certificates and spoken languages. */
export function Background({ heading, education, community, certifications, languages }: BackgroundProps) {
  return (
    <section className="block block-yellow" id="background">
      <h2>{heading}</h2>
      <div className="columns">
        <div>
          {newestFirst(education).map(({ id, degree, institution, start, end, coursework }) => (
            <article key={id} data-education={id}>
              <h3>{degree}</h3>
              <p>
                {institution}, {formatPeriod({ start, end })}
              </p>
              {coursework.length > 0 ? <p className="quiet">{listInWords(coursework)}</p> : null}
            </article>
          ))}
        </div>
        <div>
          {newestFirst(community).map(({ id, organization, organizationUrl, role, start, end, bullets }) => (
            <article key={id}>
              <h3>
                {organizationUrl ? <a href={organizationUrl}>{organization}</a> : organization}
              </h3>
              <p>
                {role}, {formatPeriod({ start, end })}
              </p>
              <ul>
                {bullets.map((bullet) => (
                  <li key={bullet}>{bullet}</li>
                ))}
              </ul>
            </article>
          ))}
          <article>
            <h3>Certificates</h3>
            <ul>
              {certifications.map(({ name, url }) => (
                <li key={url}>
                  <a href={url}>{name}</a>
                </li>
              ))}
            </ul>
          </article>
          <article>
            <h3>Languages</h3>
            <ul>
              {languages.map(({ name, proficiency }) => (
                <li key={name}>
                  {name}, {insideSentence(proficiency)}
                </li>
              ))}
            </ul>
          </article>
        </div>
      </div>
    </section>
  );
}
