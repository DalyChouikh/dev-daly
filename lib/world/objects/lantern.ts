import * as THREE from "three";
import { ball, cylinder, group, part, ring, slab } from "../kit";
import { defineObject } from "./define";

const BRASS = "#d9a22b";
const GLASS = ["#ff5a45", "#29c7ac", "#3a5cff"];

/** A six-sided Ramadan lantern with a flickering flame. */
export function createLantern() {
  const panes = Array.from({ length: 6 }, (_, i) => {
    const angle = (i * Math.PI) / 3;
    return part(slab(0.4, 0.68, 0.04, 0.03), GLASS[i % GLASS.length], {
      position: [Math.sin(angle) * 0.36, 0.56, Math.cos(angle) * 0.36],
      rotation: [0, angle, 0],
      travel: [Math.sin(angle) * 0.75, 0.1, Math.cos(angle) * 0.75],
    });
  });
  const flame = part(ball(0.12, 16, 12), new THREE.MeshBasicMaterial({ color: "#ffd76b" }), {
    position: [0, 0.62, 0],
    scale: [0.8, 1.35, 0.8],
    creases: false,
    castShadow: false,
  });
  const top = part(cylinder(0.12, 0.5, 0.34, 6), BRASS, { position: [0, 1.06, 0], travel: [0, 0.75, 0] });
  const root = group([
    part(cylinder(0.42, 0.5, 0.18, 6), BRASS, { position: [0, 0.09, 0], travel: [0, -0.35, 0] }),
    part(cylinder(0.09, 0.09, 0.34, 18), "#ffffff", { position: [0, 0.36, 0], creases: false }),
    flame,
    ...panes,
    top,
    part(ring(0.13, 0.03), BRASS, { position: [0, 1.36, 0], travel: [0, 0.85, 0], creases: false }),
  ]);
  return defineObject(
    "lantern",
    root,
    {
      top: { node: top, side: 1, height: 0.5 },
      right: { node: panes[1], side: 1, height: -0.4 },
      left: { node: panes[5], side: -1, height: -0.4 },
    },
    (time) => {
      flame.scale.y = 1.35 + Math.sin(time * 13) * 0.16;
    },
  );
}
