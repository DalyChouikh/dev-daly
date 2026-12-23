import type { Experience as ExperienceEntry } from "@/lib/content";
import { formatPeriod, newestFirst } from "@/lib/portfolio";

/** Jobs and internships, current work first. */
export function Experience({ heading, entries }: { heading: string; entries: readonly ExperienceEntry[] }) {
  return (
    <section className="block" id="experience">
      <h2>{heading}</h2>
      {newestFirst(entries).map(({ id, company, companyUrl, title, location, start, end, summary, bullets }) => (
        <article className="job" key={id} data-experience={id}>
          <header>
            <h3>{companyUrl ? <a href={companyUrl}>{company}</a> : company}</h3>
            <p>{title}</p>
            <p>{formatPeriod({ start, end })}</p>
            <p>{location}</p>
          </header>
          <div>
            {summary ? <p className="job-summary">{summary}</p> : null}
            <ul>
              {bullets.map((bullet) => (
                <li key={bullet}>{bullet}</li>
              ))}
            </ul>
          </div>
        </article>
      ))}
    </section>
  );
}
