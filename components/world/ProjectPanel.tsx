"use client";

import { useEffect, useRef, useState } from "react";
import { ClipPlayer } from "@/components/world/ClipPlayer";
import type { RoomClip, RoomProject } from "@/lib/content";
import { listInWords, nameOfLiveLink } from "@/lib/portfolio";

interface ProjectPanelProps {
  project: RoomProject | null;
  onClose: () => void;
  onNext: () => void;
  /** Passed on to the clips, see ClipPlayer. */
  mayStartLoud: boolean;
  onClipSound: (sounding: boolean) => void;
}

/** Two phone screens stand side by side. Otherwise the second clip is a smaller extra. */
function clipLayout(clips: readonly RoomClip[]): "single" | "pair" | "extra" {
  if (clips.length < 2) return "single";
  return clips.every(({ width, height }) => height > width) ? "pair" : "extra";
}

/** Details of the opened project. It keeps the last project while it slides away. */
export function ProjectPanel({ project, onClose, onNext, mayStartLoud, onClipSound }: ProjectPanelProps) {
  const closeButton = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLElement>(null);
  const [shown, setShown] = useState(project);
  if (project && project !== shown) setShown(project);
  const isOpen = project !== null;

  useEffect(() => {
    if (!project) return;
    panel.current?.scrollTo({ top: 0 });
    closeButton.current?.focus({ preventScroll: true });
  }, [project]);

  return (
    <section ref={panel} className="panel" aria-label="Project" inert={!isOpen}>
      <button ref={closeButton} type="button" className="button panel-close" onClick={onClose}>
        Close
      </button>
      {shown ? (
        <>
          <h2>{shown.name}</h2>
          <p className="panel-summary">{shown.summary}</p>
          {shown.room.numbers.length > 0 ? (
            <ul className="panel-numbers">
              {shown.room.numbers.map(({ value, label }) => (
                <li key={label}>
                  <strong>{value}</strong>
                  <span>{label}</span>
                </li>
              ))}
            </ul>
          ) : null}
          <div className="panel-actions">
            {shown.liveUrl ? (
              <a className="button button-yellow" href={shown.liveUrl} target="_blank" rel="noopener">
                {nameOfLiveLink(shown.liveUrl)}
              </a>
            ) : null}
            {shown.githubUrl ? (
              <a className="button" href={shown.githubUrl} target="_blank" rel="noopener">
                See the code
              </a>
            ) : null}
            <button type="button" className="button" onClick={onNext}>
              Open the next one
            </button>
          </div>
          <div className="panel-clips" data-layout={clipLayout(shown.room.clips)}>
            {isOpen ? shown.room.clips.map((clip) => <ClipPlayer key={clip.src} clip={clip} mayStartLoud={mayStartLoud} onSound={onClipSound} />) : null}
          </div>
          <p className="panel-stack">Made with {listInWords(shown.madeWith)}</p>
        </>
      ) : null}
    </section>
  );
}
