"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useDraft } from "@/components/admin/DraftProvider";
import { LinesField, TextField } from "@/components/admin/fields";
import { ProjectWriter } from "@/components/admin/ProjectWriter";
import { RoomSettings } from "@/components/admin/RoomSettings";
import { enterRoom } from "@/lib/admin/new-content";
import type { Project, ProjectPlace } from "@/lib/content";

const PLACES: readonly { place: ProjectPlace; name: string; what: string }[] = [
  { place: "room", name: "In the room", what: "An object that opens, with a video" },
  { place: "list", name: "In the list", what: "A short entry below the room" },
  { place: "hidden", name: "Hidden", what: "Only you see it, here" },
];

/** One project: its facts, where it shows, and its object in the room. */
export function ProjectScreen() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { content, update } = useDraft();
  const [isFull, setIsFull] = useState(false);
  const [removing, setRemoving] = useState(false);
  const { projects } = content;
  const index = projects.findIndex((project) => project.id === decodeURIComponent(id));
  const project = projects[index];

  if (!project) {
    return (
      <>
        <h1>This project does not exist</h1>
        <p>
          It may have been removed. <Link href="/admin">Back to all projects</Link>
        </p>
      </>
    );
  }

  const path = `projects.${index}`;
  const replace = (changed: Project) => update("projects", projects.map((other, position) => (position === index ? changed : other)));

  function choosePlace(place: ProjectPlace) {
    if (place === "room") {
      const placed = enterRoom(project, projects);
      setIsFull(placed === null);
      if (placed) replace(placed);
      return;
    }
    setIsFull(false);
    replace({ ...project, place });
  }

  function remove() {
    if (!removing) {
      setRemoving(true);
      return;
    }
    update("projects", projects.filter((_, position) => position !== index));
    router.push("/admin");
  }

  return (
    <>
      <p>
        <Link href="/admin">All projects</Link>
      </p>
      <h1>{project.name || "New project"}</h1>
      <ProjectWriter project={project} onChange={replace} />
      <TextField label="Name" path={`${path}.name`} value={project.name} onChange={(name) => replace({ ...project, name })} />
      <TextField label="What it is" path={`${path}.summary`} hint="One or two plain sentences a recruiter understands." value={project.summary} lines={3} improve={`The summary of the project ${project.name}. One or two sentences a recruiter understands.`} onChange={(summary) => replace({ ...project, summary })} />
      <div className="pair">
        <LinesField label="Made with" path={`${path}.madeWith`} value={project.madeWith} lines={3} onChange={(madeWith) => replace({ ...project, madeWith })} />
        <TextField label="Year" path={`${path}.year`} value={project.year} onChange={(year) => replace({ ...project, year })} />
      </div>
      <div className="pair">
        <TextField label="Link to the site" path={`${path}.liveUrl`} type="url" hint="Leave empty if it is not online. A link to GitHub releases becomes a download button." value={project.liveUrl} onChange={(liveUrl) => replace({ ...project, liveUrl })} />
        <TextField label="Link to the code" path={`${path}.githubUrl`} type="url" hint="Leave empty if it is private." value={project.githubUrl} onChange={(githubUrl) => replace({ ...project, githubUrl })} />
      </div>

      <h2>Where it shows</h2>
      <div className="places" role="group" aria-label="Where it shows">
        {PLACES.map(({ place, name, what }) => (
          <button key={place} type="button" aria-pressed={project.place === place} onClick={() => choosePlace(place)}>
            <strong>{name}</strong>
            {what}
          </button>
        ))}
      </div>
      {isFull ? (
        <p className="problem" role="alert">
          The room is full. Move another project out of it first, and its object and place become free.
        </p>
      ) : null}

      {project.place === "room" ? <RoomSettings project={project} path={`${path}.room`} onChange={(room) => replace({ ...project, room })} /> : null}

      <h2>Remove</h2>
      <p className="hint">Hiding keeps everything. Removing deletes the project and its videos when you publish.</p>
      <button type="button" className="button" onClick={remove}>
        {removing ? `Yes, remove ${project.name || "it"}` : "Remove this project"}
      </button>
    </>
  );
}
