import { formatDateRange, listInWords } from "@/lib/portfolio";
import type { Certification, Education, Language, Leadership } from "@/lib/types";

interface BackgroundProps {
  education: readonly Education[];
  leadership: readonly Leadership[];
  certifications: readonly Certification[];
  languages: readonly Language[];
}

/** School, community work, certificates and spoken languages. */
export function Background({ education, leadership, certifications, languages }: BackgroundProps) {
  return (
    <section className="block block-yellow" id="background">
      <h2>School and community</h2>
      <div className="columns">
        <div>
          {education.map(({ id, degree, institution, dateRange, coursework }) => (
            <article key={id} data-education={id}>
              <h3>{degree}</h3>
              <p>
                {institution}, {formatDateRange(dateRange)}
              </p>
              <p className="quiet">{listInWords(coursework)}</p>
            </article>
          ))}
        </div>
        <div>
          {leadership.map(({ id, organization, organizationUrl, role, dateRange, bullets }) => (
            <article key={id}>
              <h3>
                <a href={organizationUrl}>{organization}</a>
              </h3>
              <p>
                {role}, {formatDateRange(dateRange)}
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
                  {name}, {proficiency.toLowerCase()}
                </li>
              ))}
            </ul>
          </article>
        </div>
      </div>
    </section>
  );
}
