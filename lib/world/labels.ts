import { clamp } from "./timeline";

/** Screens that show details below the object instead of beside it. app/portfolio.css has the same query. */
export const PORTRAIT = "(max-aspect-ratio: 85/100), (max-width: 639px) and (max-aspect-ratio: 125/100)";

/** The stage as the visitor sees it, in CSS pixels. */
export interface View {
  width: number;
  height: number;
  portrait: boolean;
}

export interface LabelBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface LabelRequest {
  side: -1 | 1;
  /** -1 (bottom) to 1 (top). */
  height: number;
  size: { width: number; height: number };
}

const GAP = 8;
const EDGE = 10;
/** Share of a wide stage that the object keeps while its details are open. */
export const OBJECT_SHARE = 0.585;

const overlaps = (a: LabelBox, b: LabelBox): boolean =>
  a.x < b.x + b.width + GAP && a.x + a.width > b.x - GAP && a.y < b.y + b.height + GAP && a.y + a.height > b.y - GAP;

/** Puts labels left and right of an open object, inside its part of the stage and never on top of each other. */
export function layoutLabels({ width, height, portrait }: View, requests: readonly LabelRequest[]): LabelBox[] {
  const area = portrait ? width : width * OBJECT_SHARE;
  const centreX = portrait ? width / 2 : width * 0.29;
  const lane = portrait ? width * 0.27 : width * 0.215;
  const centreY = portrait ? height * 0.25 : height * 0.52;
  const reach = portrait ? height * 0.2 : height * 0.4;
  const top = portrait ? 12 : 92;
  const placed: LabelBox[] = [];
  for (const { side, height: level, size } of requests) {
    const box: LabelBox = {
      ...size,
      x: clamp(centreX + side * lane - size.width / 2, EDGE, area - size.width - EDGE),
      y: clamp(centreY - level * reach - size.height / 2, top, height - size.height - 16),
    };
    for (const other of placed) {
      if (!overlaps(box, other)) continue;
      const below = other.y + other.height + GAP;
      box.y = below + size.height < height - 12 ? below : other.y - GAP - size.height;
    }
    placed.push(box);
  }
  return placed;
}

/** A name on the desk: where its middle is, and its size. */
export interface NameBox {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Names may come this close to each other. A lowered one only goes back up when there is clearly room again, so nothing flickers. */
const NAME_GAP = { usual: 1, lowered: 9 };

/**
 * Finds the names that would cover a neighbour in a narrow window, and how many pixels lower they have to hang.
 * From left to right, the first one keeps its place.
 */
export function hangNames(names: readonly NameBox[], before: ReadonlyMap<string, number>): Map<string, number> {
  const lowered = new Map<string, number>();
  const placed: NameBox[] = [];
  for (const name of names.toSorted((a, b) => a.x - b.x)) {
    const gap = before.has(name.id) ? NAME_GAP.lowered : NAME_GAP.usual;
    const box = { ...name };
    // Each round moves it below one neighbour, so there are never more rounds than neighbours.
    for (let round = 0; round < placed.length; round++) {
      const covered = placed.find(
        (other) => Math.abs(other.x - box.x) < (other.width + box.width) / 2 + gap && Math.abs(other.y - box.y) < (other.height + box.height) / 2 + NAME_GAP.usual,
      );
      if (!covered) break;
      box.y = covered.y + (covered.height + box.height) / 2 + NAME_GAP.usual + 1;
    }
    if (box.y !== name.y) lowered.set(name.id, box.y - name.y);
    placed.push(box);
  }
  return lowered;
}

/** SVG path of a pen line from a label to a point, ending in a small ring. */
export function labelLine(box: LabelBox, target: { x: number; y: number }): string {
  const x = clamp(target.x, box.x + 12, box.x + box.width - 12);
  const y = target.y > box.y + box.height / 2 ? box.y + box.height : box.y;
  return `M${x} ${y}Q${x} ${(y + target.y) / 2} ${target.x} ${target.y}M${target.x - 4} ${target.y}a4 4 0 1 0 8 0a4 4 0 1 0 -8 0`;
}
