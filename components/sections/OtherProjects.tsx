import type { Project } from "@/lib/content";
import { listInWords, nameOfLiveLink } from "@/lib/portfolio";

interface OtherProjectsProps {
  heading: string;
  projects: readonly Project[];
  githubUrl: string;
}

/** Projects that have no object in the room. */
export function OtherProjects({ heading, projects, githubUrl }: OtherProjectsProps) {
  return (
    <section className="block block-teal" id="more-projects">
      <h2>{heading}</h2>
      <ul className="shelf">
        {projects.map((project) => (
          <li key={project.id} data-project={project.id}>
            <h3>{project.name}</h3>
            <p>{project.summary}</p>
            <p className="quiet">
              {listInWords(project.madeWith)}, {project.year}
            </p>
            {project.liveUrl ? (
              <a className="button button-yellow" href={project.liveUrl} target="_blank" rel="noopener">
                {nameOfLiveLink(project.liveUrl)}
              </a>
            ) : null}
            {project.githubUrl ? (
              <a className="button" href={project.githubUrl} target="_blank" rel="noopener">
                See the code
              </a>
            ) : null}
          </li>
        ))}
      </ul>
      <p className="block-end">
        Everything else is on <a href={githubUrl}>my GitHub</a>.
      </p>
    </section>
  );
}
