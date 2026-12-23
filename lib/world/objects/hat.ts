import { cylinder, group, part, slab } from "../kit";
import { defineObject } from "./define";

const PURPLE = "#5b1f8f";
const CARDS = ["#ffc83d", "#ff5a45", "#29c7ac"];

/** A wizard's hat that lifts off its brim and lets three cards out. */
export function createHat() {
  const cards = CARDS.map((colour, i) =>
    part(slab(0.62, 0.8, 0.04, 0.05), colour, {
      position: [0, 0.4, 0],
      scale: 0.6,
      travel: [-0.75 + i * 0.75, i === 1 ? 0.95 : 0.55, 0.75],
      turn: [0, 0.2 - i * 0.2, 0.22 - i * 0.22],
    }),
  );
  const root = group([
    ...cards,
    part(cylinder(0.95, 0.98, 0.09, 40), PURPLE, { position: [0, 0.05, 0], travel: [0, -0.25, 0] }),
    part(cylinder(0.34, 0.58, 0.62, 34), PURPLE, { position: [0, 0.38, 0], travel: [0, 1, -0.4] }),
    part(cylinder(0.57, 0.6, 0.15, 34), "#ffc83d", { position: [0, 0.16, 0], travel: [0, 0.12, 0] }),
    part(cylinder(0.02, 0.34, 0.75, 30), PURPLE, { position: [0.1, 1, 0], rotation: [0, 0, -0.32], travel: [0.12, 1.35, -0.4], turn: [0, 0, -0.2] }),
  ]);
  return defineObject("hat", root, {
    left: { node: cards[0], side: -1, height: 0.4 },
    middle: { node: cards[1], side: 1, height: 0.9 },
    right: { node: cards[2], side: 1, height: 0.2 },
  });
}
