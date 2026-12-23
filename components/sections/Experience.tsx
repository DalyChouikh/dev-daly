import { formatDateRange, normalizeContentText, sortExperience } from "@/lib/portfolio";
import type { Experience as ExperienceEntry } from "@/lib/types";

/** Jobs and internships, current work first. */
export function Experience({ entries }: { entries: readonly ExperienceEntry[] }) {
  return (
    <section className="block" id="experience">
      <h2>Where I’ve worked</h2>
      {sortExperience(entries).map(({ id, company, companyUrl, title, location, dateRange, summary, bullets }) => (
        <article className="job" key={id} data-experience={id}>
          <header>
            <h3>{companyUrl ? <a href={companyUrl}>{company}</a> : company}</h3>
            <p>{title}</p>
            <p>{formatDateRange(dateRange)}</p>
            <p>{location}</p>
          </header>
          <div>
            {summary ? <p className="job-summary">{summary}</p> : null}
            <ul>
              {bullets.map((bullet) => (
                <li key={bullet}>{normalizeContentText(bullet)}</li>
              ))}
            </ul>
          </div>
        </article>
      ))}
    </section>
  );
}
