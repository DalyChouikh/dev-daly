import { listInWords, projectName } from "@/lib/portfolio";
import type { Project } from "@/lib/types";

/** Projects that have no object in the room. */
export function OtherProjects({ projects, githubUrl }: { projects: readonly Project[]; githubUrl: string }) {
  return (
    <section className="block block-teal" id="more-projects">
      <h2>More things I built</h2>
      <ul className="shelf">
        {projects.map((project) => (
          <li key={project.id} data-project={project.id}>
            <h3>{projectName(project)}</h3>
            <p>{project.tagline}</p>
            <p className="quiet">
              {listInWords(project.techStack)}, {project.year}
            </p>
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
