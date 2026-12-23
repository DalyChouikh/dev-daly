"use client";

import { useState } from "react";
import { useDraft } from "@/components/admin/DraftProvider";
import { SuggestionList } from "@/components/admin/Suggestions";
import { useWriter } from "@/components/admin/useWriter";
import type { ProjectSuggestions, Suggestion } from "@/lib/admin/writer";
import type { Project } from "@/lib/content";
import { listInWords } from "@/lib/portfolio";
import { ROOM_OBJECTS } from "@/lib/world/catalogue";

const SUMMARY_TITLE = "What it is";

function LabelSuggestions({ labels, onUse }: { labels: Record<string, Suggestion>; onUse: () => void }) {
  const unknown = Object.values(labels).flatMap(({ unknownNumbers }) => unknownNumbers);
  return (
    <>
      <h3>Labels</h3>
      <ul className="suggestions">
        <li>
          {Object.entries(labels).map(([part, { text }]) => (
            <p key={part} className="suggestion">
              {text}
            </p>
          ))}
          {unknown.length > 0 ? <p className="problem">Not in your notes or your code: {unknown.join(", ")}. Check it before you use it.</p> : null}
          <button type="button" className="button" onClick={onUse}>
            Use these labels
          </button>
        </li>
      </ul>
    </>
  );
}

interface ProjectWriterProps {
  project: Project;
  onChange: (project: Project) => void;
}

/** Writes a project's texts from its code on GitHub and a few notes. Each part is used only when chosen. */
export function ProjectWriter({ project, onChange }: ProjectWriterProps) {
  const { canWrite } = useDraft();
  const { ask, result, writing, problem } = useWriter<ProjectSuggestions>();
  const [notes, setNotes] = useState("");
  const [earlier, setEarlier] = useState<string[]>([]);
  if (!canWrite) return null;

  const room = project.place === "room" ? project.room : null;
  const { labels, madeWith, summaries } = result ?? { labels: null, madeWith: [], summaries: [] };
  // The object can change after the suggestions were written for another one.
  const fittingLabels = room && labels && ROOM_OBJECTS[room.object].every((part) => part in labels) ? labels : null;

  async function write() {
    const answer = await ask({ task: "project", name: project.name || "New project", githubUrl: project.githubUrl, notes, object: room?.object ?? null, earlier });
    if (answer) setEarlier((seen) => [...seen, ...answer.summaries.map(({ text }) => text)].slice(-6));
  }

  return (
    <details className="card writer-card">
      <summary>Write with AI</summary>
      <div className="field">
        <label htmlFor="writer-notes">What should it know?</label>
        <p className="hint" id="writer-notes-hint">
          {project.githubUrl ? "It reads the README of your code. Add what is not in there: who uses it, what was hard, what you did yourself." : "Add a link to the code below, or write a few notes here."}{" "}
          Google may read what you send on its free plan, so leave out anything private.
        </p>
        <textarea id="writer-notes" aria-describedby="writer-notes-hint" rows={3} value={notes} onChange={(event) => setNotes(event.target.value)} />
      </div>
      <button type="button" className="button" disabled={writing || (!project.githubUrl && !notes.trim())} onClick={write}>
        {writing ? "Reading and writing…" : result ? "Suggest something else" : "Suggest texts"}
      </button>
      <div role="status">{problem ? <p className="problem">{problem}</p> : null}</div>
      {result ? (
        <>
          <h3>{SUMMARY_TITLE}</h3>
          <SuggestionList suggestions={summaries} current={project.summary} onUse={(summary) => onChange({ ...project, summary })} />
          <h3>Made with</h3>
          <SuggestionList
            suggestions={[{ text: listInWords(madeWith), unknownNumbers: [] }]}
            current={listInWords(project.madeWith)}
            onUse={() => onChange({ ...project, madeWith })}
          />
          {fittingLabels && project.place === "room" ? (
            <LabelSuggestions
              labels={fittingLabels}
              onUse={() => onChange({ ...project, room: { ...project.room, labels: Object.fromEntries(Object.entries(fittingLabels).map(([part, { text }]) => [part, text])) } })}
            />
          ) : null}
          <p className="hint">{result.note}</p>
        </>
      ) : null}
    </details>
  );
}
