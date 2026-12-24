/** Moves the HTML that lies over the picture: the words of the story, the name tags and the labels. */
import * as THREE from "three";
import type { DeskPart } from "./desk";
import { hangNames, labelLine, layoutLabels, type View } from "./labels";
import type { LabelAnchor } from "./objects";
import type { TagPosition } from "./showcase";
import { BACKDROPS, between, captionState, STORY_SCENE_IDS, type StorySceneId } from "./timeline";

/** The elements the page hands over. React renders them, the overlay only moves them. */
export interface OverlayElements {
  root: HTMLElement;
  stage: HTMLElement;
  word: HTMLElement;
  captions: ReadonlyMap<StorySceneId, HTMLElement>;
  tags: ReadonlyMap<string, HTMLElement>;
  /** Holds one element per label of the open project, marked with data-label. */
  labels: HTMLElement;
  lines: SVGPathElement;
}

export interface OpenLabels {
  opacity: number;
  points: Record<string, { x: number; y: number }>;
  anchors: Record<string, LabelAnchor>;
}

export interface Overlay {
  /** Where the text under the big word begins, needed to place the remote on phones. */
  introTop: () => number;
  updateStory: (now: number, part: DeskPart) => void;
  updateTags: (tags: readonly TagPosition[], view: View) => void;
  updateLabels: (view: View, open: OpenLabels | null) => void;
}

const colours = BACKDROPS.map(({ at, colour }) => ({ at, colour: new THREE.Color(colour) }));

function backdropAt(now: number, into: THREE.Color): THREE.Color {
  const next = colours.findIndex(({ at }) => now <= at);
  if (next < 0) return into.copy(colours[colours.length - 1].colour);
  if (next === 0) return into.copy(colours[0].colour);
  const from = colours[next - 1];
  const to = colours[next];
  return into.copy(from.colour).lerp(to.colour, between(now, from.at, to.at));
}

export function createOverlay({ root, stage, word, captions, tags, labels, lines }: OverlayElements): Overlay {
  const colour = new THREE.Color();
  /** How much lower some names hang than usual, so they do not cover their neighbours. */
  let lowered: ReadonlyMap<string, number> = new Map();
  return {
    introTop: () => captions.get("intro")?.offsetTop ?? 0,

    updateStory(now, part) {
      stage.style.backgroundColor = `#${backdropAt(now, colour).getHexString()}`;
      root.dataset.night = String(now > 5.65 && now < 10.55);
      root.dataset.desk = part;
      word.style.transform = `translateY(${-between(now, 0.5, 1.5) * 110}%)`;
      word.style.visibility = now > 1.5 ? "hidden" : "visible";
      STORY_SCENE_IDS.forEach((id) => {
        const caption = captions.get(id);
        if (!caption) return;
        const { opacity, offset } = captionState(id, now);
        caption.style.opacity = String(opacity);
        caption.style.visibility = opacity > 0.01 ? "visible" : "hidden";
        caption.style.transform = `translateY(${offset}px)`;
      });
    },

    updateTags(positions, { width, portrait }) {
      const names = positions.flatMap(({ id, x, y }) => {
        const tag = tags.get(id);
        return tag ? [{ id, x, y, width: tag.offsetWidth, height: tag.offsetHeight }] : [];
      });
      lowered = hangNames(names, lowered);
      positions.forEach(({ id, x, y, visible, highlighted }) => {
        const tag = tags.get(id);
        if (!tag) return;
        tag.style.transform = `translate(-50%, -50%) translate(${x.toFixed(1)}px, ${(y + (lowered.get(id) ?? 0)).toFixed(1)}px)`;
        // Portrait screens cut the desk off at both sides. A name appears when all of it can be read.
        const cutOff = portrait && Math.abs(x - width / 2) + tag.offsetWidth / 2 > width / 2;
        tag.style.opacity = visible && !cutOff ? "1" : "0";
        tag.style.pointerEvents = visible ? "auto" : "none";
        tag.tabIndex = visible ? 0 : -1;
        tag.dataset.highlighted = String(highlighted);
      });
    },

    updateLabels(view, open) {
      const elements = Array.from(labels.querySelectorAll<HTMLElement>("[data-label]"));
      const known = open ? elements.filter(({ dataset }) => dataset.label && open.anchors[dataset.label]) : [];
      if (!open || known.length === 0) {
        lines.setAttribute("d", "");
        return;
      }
      const requests = known.map((element) => {
        const { side, height } = open.anchors[element.dataset.label ?? ""];
        return { side, height, size: { width: element.offsetWidth, height: element.offsetHeight } };
      });
      const boxes = layoutLabels(view, requests);
      known.forEach((element, i) => {
        element.style.transform = `translate(${boxes[i].x}px, ${boxes[i].y}px)`;
        element.style.opacity = String(open.opacity);
      });
      const path = known.map(({ dataset }, i) => labelLine(boxes[i], open.points[dataset.label ?? ""])).join("");
      lines.setAttribute("d", open.opacity > 0 ? path : "");
      lines.style.opacity = String(open.opacity);
    },
  };
}
