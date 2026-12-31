"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPlayer, type Player } from "@/lib/music/player";
import type { Place } from "@/lib/music/score";

/** "untouched" until the visitor turns the music on for the first time. Browsers do not allow it to start by itself. */
export type MusicState = "untouched" | "loading" | "on" | "off" | "failed";

const BUTTON_TEXT: Record<MusicState, string> = {
  untouched: "Play with music",
  loading: "Loading the music",
  on: "Turn music off",
  off: "Play with music",
  failed: "The music did not load. Try again",
};

interface Music {
  state: MusicState;
  toggle: () => void;
  /** Tells the music that a clip's sound begins (true) or ends (false). */
  onClipSound: (sounding: boolean) => void;
}

/** The song that follows the visitor. `whereIsTheVisitor` has to stay the same function. */
export function useMusic(whereIsTheVisitor: () => Place, projectOpen: boolean): Music {
  const [state, setState] = useState<MusicState>("untouched");
  const [clipsSounding, setClipsSounding] = useState(0);
  const player = useRef<Player | null>(null);
  /** What was asked for last. Loading takes a while, and the visitor can change their mind meanwhile. */
  const wanted = useRef(false);

  const toggle = useCallback(() => {
    async function start() {
      player.current ??= createPlayer(whereIsTheVisitor);
      await player.current.play();
      if (wanted.current) setState("on");
    }
    wanted.current = !wanted.current;
    if (!wanted.current) {
      player.current?.pause();
      setState("off");
      return;
    }
    setState("loading");
    start().catch(() => {
      wanted.current = false;
      player.current?.pause();
      setState("failed");
    });
  }, [whereIsTheVisitor]);

  const onClipSound = useCallback((sounding: boolean) => setClipsSounding((count) => count + (sounding ? 1 : -1)), []);

  useEffect(() => {
    player.current?.setSurroundings({ projectOpen, clipSounding: clipsSounding > 0 });
  }, [projectOpen, clipsSounding, state]);

  useEffect(
    () => () => {
      player.current?.dispose();
      player.current = null;
      wanted.current = false;
    },
    [],
  );

  return { state, toggle, onClipSound };
}

/** Turns the music on and off on the first screen. */
export function MusicInvitation({ state, toggle }: Pick<Music, "state" | "toggle">) {
  return (
    <button type="button" className="button music-invitation" aria-busy={state === "loading"} onClick={toggle}>
      <Speaker silent={state !== "on"} />
      {BUTTON_TEXT[state]}
    </button>
  );
}

/** The same switch as a small button that stays in the corner of the screen. */
export function MusicSwitch({ state, toggle }: Pick<Music, "state" | "toggle">) {
  return (
    <button type="button" className="button music-switch" data-state={state} aria-label={BUTTON_TEXT[state]} aria-busy={state === "loading"} onClick={toggle}>
      <Speaker silent={state !== "on"} />
    </button>
  );
}

function Speaker({ silent }: { silent: boolean }) {
  return (
    <svg className="speaker" viewBox="0 0 24 24" aria-hidden="true">
      <path className="speaker-box" d="M3.5 9.2v5.6h3.6l5 4.2V5l-5 4.2z" />
      {silent ? <path d="m16 9.4 5.2 5.2m0-5.2L16 14.6" /> : <path d="M15.6 9.2a4.2 4.2 0 0 1 0 5.6m2.8-8.2a8 8 0 0 1 0 10.8" />}
    </svg>
  );
}
