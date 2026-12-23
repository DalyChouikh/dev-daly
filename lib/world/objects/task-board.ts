import type { Vec3 } from "../catalogue";
import { box, cylinder, FACING, group, INK, part, slab } from "../kit";
import { defineObject } from "./define";

const CARDS: { x: number; y: number; colour: string; travel: Vec3 }[] = [
  { x: -0.44, y: 0.85, colour: "#ffffff", travel: [-0.55, 0.2, 0.7] },
  { x: -0.44, y: 0.5, colour: "#ffe08a", travel: [-0.65, -0.1, 0.9] },
  { x: 0, y: 0.85, colour: "#bfe9ff", travel: [0, 0.35, 1] },
  { x: 0.44, y: 0.85, colour: "#ffc4dc", travel: [0.6, 0.2, 0.8] },
  { x: 0.44, y: 0.5, colour: "#c9f2d2", travel: [0.7, -0.1, 0.7] },
];

/** A cork board whose notes come off the pins. */
export function createTaskBoard() {
  const cards = CARDS.map(({ x, y, colour, travel }, i) =>
    part(slab(0.36, 0.26, 0.03, 0.02), colour, {
      position: [x, y, 0.06],
      travel,
      turn: [0, 0, (i - 2) * 0.09],
      children: [
        part(cylinder(0.025, 0.025, 0.05, 8), "#ff3f3f", { position: [0, 0.1, 0.03], rotation: FACING, creases: false }),
        part(box(0.2, 0.025, 0.035), INK, { position: [-0.02, 0, 0.003], outline: false, creases: false }),
        part(box(0.13, 0.025, 0.035), INK, { position: [-0.05, -0.06, 0.003], outline: false, creases: false }),
      ],
    }),
  );
  const root = group([
    part(slab(1.5, 1.1, 0.08, 0.05), "#c97b3c", { position: [0, 0.62, 0], travel: [0, 0, -0.5] }),
    part(slab(1.36, 0.96, 0.03, 0.02), "#f0c48a", { position: [0, 0.62, 0.04], travel: [0, 0, -0.5] }),
    ...cards,
    part(box(0.08, 0.5, 0.4), "#c97b3c", { position: [0, 0.2, -0.2], rotation: [0.4, 0, 0], travel: [0, 0, -0.8] }),
  ]);
  return defineObject("task-board", root, {
    left: { node: cards[0], side: -1, height: 0.6 },
    right: { node: cards[3], side: 1, height: 0.6 },
  });
}
