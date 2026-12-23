import * as THREE from "three";
import { box, extrude, group, INK, part, slab } from "../kit";
import { defineObject } from "./define";

const STAMPS = ["#ff5a45", "#ffc83d", "#6a4df5", "#29c7ac"];

function boxProfile(): THREE.Shape {
  const shape = new THREE.Shape();
  shape.moveTo(-0.4, -0.35);
  shape.lineTo(0.4, -0.35);
  shape.lineTo(0.4, 0.1);
  shape.absarc(0, 0.1, 0.4, 0, Math.PI);
  shape.closePath();
  return shape;
}

/** A letter box that sends four different letters flying. */
export function createMailbox() {
  const profile = boxProfile();
  const letters = STAMPS.map((stamp, i) =>
    part(slab(0.66, 0.42, 0.04, 0.02), "#ffffff", {
      position: [0, 0.62, 0.05],
      scale: 0.9,
      travel: [-1 + i * 0.68, 0.95 + (i % 3 ? 0.28 : 0), 0.8],
      turn: [0, 0, 0.28 - i * 0.19],
      children: [
        part(slab(0.13, 0.15, 0.05, 0.01), stamp, { position: [0.22, 0.1, 0.01] }),
        part(box(0.3, 0.03, 0.05), INK, { position: [-0.12, -0.02, 0.01], outline: false, creases: false }),
        part(box(0.2, 0.03, 0.05), INK, { position: [-0.17, -0.1, 0.01], outline: false, creases: false }),
      ],
    }),
  );
  const door = part(extrude("mailbox", profile, 0.06), "#167db0", { position: [0, 0.72, 0.5], travel: [0, -0.55, 0.75], turn: [1.3, 0, 0] });
  const root = group([
    part(box(0.2, 0.4, 0.2), "#c97b3c", { position: [0, 0.2, 0] }),
    ...letters,
    part(extrude("mailbox", profile, 1), "#1f9bd6", { position: [0, 0.72, -0.05], travel: [0, -0.1, -0.5] }),
    door,
    part(box(0.05, 0.5, 0.09), "#ff3f3f", { position: [0.44, 0.95, -0.1], travel: [0.25, 0.15, -0.5] }),
  ]);
  return defineObject("mailbox", root, {
    first: { node: letters[0], side: -1, height: 0.7 },
    last: { node: letters[3], side: 1, height: 0.6 },
    door: { node: door, side: -1, height: -0.6 },
  });
}
