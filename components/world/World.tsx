"use client";

import { type CSSProperties, type MouseEvent, type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { MusicInvitation, MusicSwitch, useMusic } from "@/components/world/Music";
import { ProjectPanel } from "@/components/world/ProjectPanel";
import { type Profile, RESUME_URL, type RoomProject, type Story } from "@/lib/content";
import { wantsLessMotion } from "@/lib/motion";
import { signatureOf } from "@/lib/portfolio";
import type { World as WorldEngine } from "@/lib/world";
import { DESK_PARTS, partOf } from "@/lib/world/desk";
import { topOfMoment } from "@/lib/world/scrolling";
import { PROJECTS_AT, STOPS, STORY_SCENE_IDS, type StorySceneId } from "@/lib/world/timeline";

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

interface DeskHintProps {
  onStep: (direction: -1 | 1) => void;
}

/** Phones see one part of the desk at a time. This says so, and has arrows for everyone who does not swipe. */
function DeskHint({ onStep }: DeskHintProps) {
  return (
    <div className="caption-hint">
      <p>Swipe left or right to see them all.</p>
      <div className="desk-steps">
        <button type="button" data-end="left" aria-label="Further left on the desk" onClick={() => onStep(-1)}>
          <Arrow d="M9.5 2.5 4 8l5.5 5.5" />
        </button>
        {DESK_PARTS.map((part) => (
          <i key={part} data-part={part} aria-hidden="true" />
        ))}
        <button type="button" data-end="right" aria-label="Further right on the desk" onClick={() => onStep(1)}>
          <Arrow d="M6.5 2.5 12 8l-5.5 5.5" />
        </button>
      </div>
    </div>
  );
}

function Arrow({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <path d={d} />
    </svg>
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
  /** The moment of the last drawing. The music follows the picture, not the scroll position. */
  const moment = useRef(0);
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

  const whereIsTheVisitor = useCallback(() => {
    const screen = window.innerHeight;
    return {
      moment: moment.current,
      factsTop: need(track.current).getBoundingClientRect().bottom / screen,
      contactTop: need(document.getElementById("contact")).getBoundingClientRect().top / screen,
    };
  }, []);
  const { state: musicState, toggle: toggleMusic, onClipSound } = useMusic(whereIsTheVisitor, openId !== null);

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
        onPower: toggleMusic,
        onMoment(now) {
          moment.current = now;
        },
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
  }, [scenery, show, captions, tags, toggleMusic]);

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

  /** Phones only show part of the desk, so focusing a name tag that is out of sight walks to it. */
  function reveal(tag: HTMLElement, project: RoomProject) {
    const { left, width } = tag.getBoundingClientRect();
    const middle = left + width / 2;
    if (middle > 0 && middle < window.innerWidth) return;
    engine.current?.showPart(partOf(project.room.spot));
  }

  function travel(event: MouseEvent<HTMLAnchorElement>, id: string) {
    show(null);
    const goal = STORY_STOPS.get(id);
    if (goal === undefined || status !== "ready") return;
    event.preventDefault();
    const top = pageTopOf(goal);
    if (Math.abs(top - window.scrollY) < window.innerHeight * LONGEST_SCROLL) {
      window.scrollTo({ top, behavior: wantsLessMotion() ? "instant" : "smooth" });
      return;
    }
    setTravelling(true);
    curtain.current = setTimeout(() => {
      window.scrollTo({ top, behavior: "instant" });
      engine.current?.jumpTo(goal);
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
        <MusicSwitch state={musicState} toggle={toggleMusic} />

        {STORY_SCENE_IDS.map((id) => {
          const { title, text } = story.scenes[id];
          return (
            <div key={id} ref={keep(captions, id)} className="caption" data-scene={id}>
              {title ? <p className="caption-title">{title}</p> : null}
              {text ? <p className="caption-text">{text}</p> : null}
              {id === "intro" ? (
                <>
                  <p className="caption-signature">{signature}</p>
                  <MusicInvitation state={musicState} toggle={toggleMusic} />
                </>
              ) : null}
              {id === "room" ? <DeskHint onStep={(direction) => engine.current?.stepAside(direction)} /> : null}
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

        <ProjectPanel project={openProject} onClose={close} onNext={showNext} mayStartLoud={musicState !== "off"} onClipSound={onClipSound} />
        <div className="world-curtain" aria-hidden="true" />
      </div>
      {STOPS.map((moment, index) => (
        <div key={moment} className="world-stop" style={{ "--before": index } as CSSProperties} aria-hidden="true" />
      ))}
      {children}
    </section>
  );
}
