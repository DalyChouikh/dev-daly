"use client";

import { type FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getYear } from "date-fns";
import { useDraft } from "@/components/admin/DraftProvider";
import { HeadingField } from "@/components/admin/HeadingField";
import { RoomMap } from "@/components/admin/RoomMap";
import type { RepositoryFacts } from "@/lib/admin/github";
import { freshId } from "@/lib/admin/new-content";
import type { Project } from "@/lib/content";
import { getListedProjects } from "@/lib/portfolio";

const isGitHubLink = (text: string) => text.startsWith("https://github.com/");

async function readFacts(url: string): Promise<RepositoryFacts> {
  const response = await fetch("/api/admin/repository", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url }) });
  const answer: RepositoryFacts & { error?: string } = await response.json();
  if (!response.ok) throw new Error(answer.error ?? "GitHub did not answer");
  return answer;
}

/** Starts a hidden project from a name, or from what GitHub knows about a repository. */
function NewProject() {
  const router = useRouter();
  const { content, update } = useDraft();
  const [text, setText] = useState("");
  const [reading, setReading] = useState(false);
  const [problem, setProblem] = useState("");

  function add(facts: Pick<Project, "name"> & Partial<Project>) {
    const project: Project = {
      id: freshId(facts.name, content.projects),
      summary: "",
      madeWith: [],
      year: String(getYear(new Date())),
      githubUrl: "",
      liveUrl: "",
      ...facts,
      place: "hidden",
      room: undefined,
    };
    update("projects", [...content.projects, project]);
    router.push(`/admin/projects/${project.id}`);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const start = text.trim();
    if (!start || reading) return;
    if (!isGitHubLink(start)) {
      add({ name: start });
      return;
    }
    setReading(true);
    setProblem("");
    try {
      const { name, description, tools, website, year } = await readFacts(start);
      add({ name, summary: description, madeWith: tools, year, githubUrl: start, liveUrl: website });
    } catch (error) {
      setProblem(error instanceof Error ? error.message : "GitHub did not answer");
      setReading(false);
    }
  }

  return (
    <form className="card" onSubmit={submit}>
      <div className="field">
        <label htmlFor="new-project">New project</label>
        <p className="hint" id="new-project-hint">
          Type a name, or paste a GitHub link to fill in what GitHub knows. It stays hidden until you place it.
        </p>
        <div className="row">
          <input id="new-project" aria-describedby="new-project-hint" value={text} onChange={(event) => setText(event.target.value)} />
          <button type="submit" className="button" disabled={reading || !text.trim()}>
            {reading ? "Asking GitHub…" : "Add project"}
          </button>
        </div>
        {problem ? (
          <p className="problem" role="alert">
            {problem}
          </p>
        ) : null}
      </div>
    </form>
  );
}

function ProjectLinks({ projects }: { projects: readonly Project[] }) {
  return (
    <ul className="project-links">
      {projects.map(({ id, name, summary, year }) => (
        <li key={id}>
          <Link href={`/admin/projects/${id}`}>{name || "New project"}</Link> <span>{year}</span>
          <p>{summary}</p>
        </li>
      ))}
    </ul>
  );
}

/** Every project: the room as a map, then the list below it, then what is hidden. */
export function ProjectsScreen() {
  const { projects } = useDraft().content;
  const hidden = projects.filter(({ place }) => place === "hidden");
  return (
    <>
      <h1>Projects</h1>
      <p className="lead">Choose an object to edit its project.</p>
      <RoomMap projects={projects} />
      <NewProject />
      <h2>Listed below the room</h2>
      <HeadingField section="projects" />
      <ProjectLinks projects={getListedProjects(projects)} />
      {hidden.length > 0 ? (
        <>
          <h2>Hidden</h2>
          <ProjectLinks projects={hidden} />
        </>
      ) : null}
    </>
  );
}
