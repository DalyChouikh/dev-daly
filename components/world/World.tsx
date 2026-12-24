"use client";

import { type CSSProperties, type MouseEvent, type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { ProjectPanel } from "@/components/world/ProjectPanel";
import { type Profile, RESUME_URL, type RoomProject, type Story } from "@/lib/content";
import { wantsLessMotion } from "@/lib/motion";
import { signatureOf } from "@/lib/portfolio";
import type { World as WorldEngine } from "@/lib/world";
import { ROOM_SPOTS } from "@/lib/world/catalogue";
import { topOfMoment } from "@/lib/world/scrolling";
import { DESK_STOPS, deskPartAt, momentAtDesk, PROJECTS_AT, STORY_SCENE_IDS, type StorySceneId, stopsFor } from "@/lib/world/timeline";

const NAV_ITEMS = [
  { id: "story", label: "My story" },
  { id: "projects", label: "Projects" },
  { id: "experience", label: "Experience" },
  { id: "contact", label: "Contact" },
];
/** Navigation targets that are moments of the story instead of sections further down. */
const STORY_STOPS = new Map([
  ["story", 0],
  ["projects", PROJECTS_AT],
]);
/** Longer jumps fade out and in instead of racing through every scene. */
const LONGEST_SCROLL = 3;
const CURTAIN_MS = 260;
/** Phones have the most stops. Where fewer are needed, the styles leave the last one out. */
const STOPS = stopsFor(true);

type Status = "loading" | "ready" | "unavailable";

interface WorldProps {
  story: Story;
  projects: readonly RoomProject[];
  profile: Profile;
  /** The same projects as a plain list, for search engines and browsers without 3D. */
  children: ReactNode;
}

function need<Element>(element: Element | null | undefined): Element {
  if (!element) throw new Error("The world was mounted without all of its elements");
  return element;
}

/** Everything the 3D draws by itself. The rest are words, which React changes without starting the 3D again. */
const sceneryOf = (story: Story, projects: readonly RoomProject[]) => ({
  word: story.word,
  projects: projects.map(({ id, room: { object, spot, colour } }) => ({ id, object, spot, colour })),
});

/** Phones see one part of the desk at a time. This says how many projects are still to come. */
function DeskHint({ projects }: { projects: readonly RoomProject[] }) {
  const moments = projects.map(({ room }) => momentAtDesk(ROOM_SPOTS[room.spot].position[0]));
  return (
    <div className="caption-hint">
      {DESK_STOPS.map((stop) => {
        const more = moments.filter((moment) => moment > stop).length;
        return (
          <p key={stop} data-part={deskPartAt(stop)}>
            {more > 0 ? `Swipe for ${more} more.` : "Scroll for more."}
          </p>
        );
      })}
      <span className="desk-parts" aria-hidden="true">
        {DESK_STOPS.map((stop) => (
          <i key={stop} data-part={deskPartAt(stop)} />
        ))}
      </span>
    </div>
  );
}

/** The scrolling story and the 3D room. The words are plain HTML, the picture loads on top of them. */
export function World({ story, projects, profile, children }: WorldProps) {
  const track = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const word = useRef<HTMLHeadingElement>(null);
  const labels = useRef<HTMLDivElement>(null);
  const lines = useRef<SVGPathElement>(null);
  const engine = useRef<WorldEngine | null>(null);
  const curtain = useRef<ReturnType<typeof setTimeout>>(undefined);
  // Filled by the elements themselves as they mount. The engine reads them, React never does.
  const [captions] = useState(() => new Map<StorySceneId, HTMLElement>());
  const [tags] = useState(() => new Map<string, HTMLElement>());
  const [status, setStatus] = useState<Status>("loading");
  const [openId, setOpenId] = useState<string | null>(null);
  /** For the 3D, which can start again while a project is open. */
  const latestOpenId = useRef<string | null>(null);
  const [travelling, setTravelling] = useState(false);
  const openProject = projects.find(({ id }) => id === openId) ?? null;
  const signature = signatureOf(profile);

  // Only the admin's preview ever changes the scenery.
  const nextScenery = sceneryOf(story, projects);
  const [scenery, setScenery] = useState(nextScenery);
  if (JSON.stringify(scenery) !== JSON.stringify(nextScenery)) setScenery(nextScenery);

  const show = useCallback((id: string | null) => {
    engine.current?.open(id);
    latestOpenId.current = id;
    setOpenId(id);
  }, []);

  const close = useCallback(() => {
    const tag = openId ? tags.get(openId) : null;
    show(null);
    tag?.focus({ preventScroll: true });
  }, [openId, show, tags]);

  useEffect(() => {
    let abandoned = false;
    async function start() {
      const root = need(track.current);
      // The variable also names a fallback font, which some devices do not have.
      const [displayFont] = getComputedStyle(root).getPropertyValue("--font-grandstander").split(",");
      const fontReady = document.fonts.load(`700 40px ${displayFont}`).catch(() => []);
      const [{ createWorld }] = await Promise.all([import("@/lib/world"), fontReady]);
      if (abandoned) return;
      const world = await createWorld({
        root,
        track: root,
        stage: need(stage.current),
        canvas: need(canvas.current),
        word: need(word.current),
        labels: need(labels.current),
        lines: need(lines.current),
        captions,
        tags,
        projects: scenery.projects,
        displayFont,
        reducedMotion: wantsLessMotion(),
        onPick: show,
        onWalk: (moment) => window.scrollTo({ top: topOfMoment(root, moment), behavior: "instant" }),
      });
      if (abandoned) {
        world.dispose();
        return;
      }
      engine.current = world;
      if (latestOpenId.current) world.open(latestOpenId.current);
      setStatus("ready");
    }
    // Without WebGL the plain list of projects takes over.
    start().catch((error: Error) => {
      if (abandoned) return;
      setStatus("unavailable");
      if (process.env.NODE_ENV === "development") reportError(error);
    });
    return () => {
      abandoned = true;
      engine.current?.dispose();
      engine.current = null;
    };
  }, [scenery, show, captions, tags]);

  useEffect(() => {
    if (!openId) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [openId, close]);

  useEffect(() => () => clearTimeout(curtain.current), []);

  const pageTopOf = (moment: number) => topOfMoment(need(track.current), moment);

  /** Phones only show part of the desk, so focusing a name tag that is out of sight scrolls to it. */
  function reveal(tag: HTMLElement, { room }: RoomProject) {
    const { left, width } = tag.getBoundingClientRect();
    const middle = left + width / 2;
    if (middle > 0 && middle < window.innerWidth) return;
    window.scrollTo({ top: pageTopOf(momentAtDesk(ROOM_SPOTS[room.spot].position[0])), behavior: wantsLessMotion() ? "instant" : "smooth" });
  }

  function travel(event: MouseEvent<HTMLAnchorElement>, id: string) {
    show(null);
    const moment = STORY_STOPS.get(id);
    if (moment === undefined || status !== "ready") return;
    event.preventDefault();
    const top = pageTopOf(moment);
    if (Math.abs(top - window.scrollY) < window.innerHeight * LONGEST_SCROLL) {
      window.scrollTo({ top, behavior: wantsLessMotion() ? "instant" : "smooth" });
      return;
    }
    setTravelling(true);
    curtain.current = setTimeout(() => {
      window.scrollTo({ top, behavior: "instant" });
      engine.current?.jumpTo(moment);
      setTravelling(false);
    }, CURTAIN_MS);
  }

  function showNext() {
    const index = projects.findIndex(({ id }) => id === openId);
    show(projects[(index + 1) % projects.length].id);
  }

  const keep = <Id,>(elements: Map<Id, HTMLElement>, id: Id) => (element: HTMLElement | null) => {
    if (element) elements.set(id, element);
    else elements.delete(id);
  };

  return (
    <section ref={track} className="world" id="story" data-status={status} data-open={openId !== null} data-travelling={travelling} aria-label="My story and projects">
      <div ref={stage} className="world-stage">
        <h1 ref={word} className="world-word">
          <span className="visually-hidden">{signatureOf({ ...profile, displayName: profile.name })}</span>
          <span aria-hidden="true">{story.word}</span>
        </h1>
        <canvas ref={canvas} className="world-canvas" aria-hidden="true" />

        <header className="world-header">
          <a href="#story" className="world-logo" onClick={(event) => travel(event, "story")} aria-label={`${profile.displayName}, back to the start`}>
            <BrandLogo label="" />
          </a>
          <nav aria-label="Main">
            {NAV_ITEMS.map(({ id, label }) => (
              <a key={id} href={`#${id}`} className="button nav-link" onClick={(event) => travel(event, id)}>
                {label}
              </a>
            ))}
            <a href={RESUME_URL} className="button button-yellow" target="_blank" rel="noopener">
              Résumé
            </a>
          </nav>
        </header>

        {STORY_SCENE_IDS.map((id) => {
          const { title, text } = story.scenes[id];
          return (
            <div key={id} ref={keep(captions, id)} className="caption" data-scene={id}>
              {title ? <p className="caption-title">{title}</p> : null}
              {text ? <p className="caption-text">{text}</p> : null}
              {id === "intro" ? <p className="caption-signature">{signature}</p> : null}
              {id === "room" ? <DeskHint projects={projects} /> : null}
            </div>
          );
        })}

        <div className="world-tags">
          {projects.map((project) => (
            <button
              key={project.id}
              ref={keep(tags, project.id)}
              type="button"
              className="world-tag"
              data-tag={project.id}
              tabIndex={-1}
              onClick={() => show(project.id)}
              onFocus={(event) => reveal(event.currentTarget, project)}
            >
              {project.name}
            </button>
          ))}
        </div>

        <svg className="world-lines" aria-hidden="true">
          <path ref={lines} />
        </svg>
        <div ref={labels} className="world-labels" aria-hidden="true">
          {openProject
            ? Object.entries(openProject.room.labels).map(([part, text]) => (
                <p key={`${openProject.id} ${part}`} data-label={part}>
                  {text}
                </p>
              ))
            : null}
        </div>

        <ProjectPanel project={openProject} onClose={close} onNext={showNext} />
        <div className="world-curtain" aria-hidden="true" />
      </div>
      {STOPS.map((moment, index) => (
        <div key={moment} className="world-stop" style={{ "--before": index } as CSSProperties} aria-hidden="true" />
      ))}
      {children}
    </section>
  );
}
