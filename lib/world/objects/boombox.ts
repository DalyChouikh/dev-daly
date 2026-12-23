import { ball, box, cylinder, FACING, group, INK, panel, part, ring, slab } from "../kit";
import { defineObject } from "./define";

const TAPES = ["#ff7b3d", "#29c7ac", "#ff86bd"];
const BUTTONS = ["#ffffff", "#ffffff", "#5bd68a", "#ff3f3f"];

/** A cassette player: the board and its tapes come out between the two halves of the case. */
export function createBoombox() {
  const cones = [-0.82, 0.82].map(() =>
    part(cylinder(0.36, 0.2, 0.1, 30), INK, { rotation: FACING, position: [0, 0, 0.06], creases: false }),
  );
  const speakers = [-0.82, 0.82].map((x, index) =>
    group(
      [
        part(cylinder(0.46, 0.46, 0.12, 34), "#ffc83d", { rotation: FACING }),
        cones[index],
        part(ball(0.13), "#ff5a78", { position: [0, 0, 0.1], creases: false }),
      ],
      { position: [x, 0.62, 0.3], travel: [x * 0.55, 0, 1.35] },
    ),
  );
  const tapes = TAPES.map((colour, i) =>
    group(
      [
        part(slab(0.72, 0.46, 0.1, 0.05), colour),
        part(slab(0.5, 0.2, 0.11, 0.04), "#ffffff", { position: [0, 0.04, 0] }),
        ...[-0.12, 0.12].map((x) => part(cylinder(0.06, 0.06, 0.13, 12), INK, { position: [x, 0.04, 0], rotation: FACING, creases: false })),
      ],
      { position: [0, 0.6, 0.05 - i * 0.02], travel: [-0.55 + i * 0.55, 1.15 + i * 0.16, 0.6 - i * 0.2], turn: [0, 0, 0.18 - i * 0.18] },
    ),
  );
  const board = part(slab(1.5, 0.8, 0.07, 0.05), "#19a866", {
    position: [0, 0.62, 0],
    travel: [0, -0.35, 0.05],
    children: [
      part(box(0.36, 0.36, 0.1), INK, { position: [0, 0, 0.07], creases: false }),
      part(box(0.2, 0.3, 0.08), "#ffc83d", { position: [0.5, 0, 0.06] }),
      part(box(0.2, 0.3, 0.08), "#ffc83d", { position: [-0.5, 0, 0.06] }),
    ],
  });
  const front = part(panel("boombox front", 2.5, 1.24, 0.26, 0.18, [[0, 0.05, 0.66, 0.42, 0.06]]), "#6a4df5", {
    position: [0, 0.62, 0.13],
    travel: [0, 0, 0.75],
  });
  const buttons = group(
    BUTTONS.map((colour, i) => part(box(0.2, 0.12, 0.2), colour, { position: [-0.42 + i * 0.28, 0, 0] })),
    { position: [0, 1.28, 0], travel: [0, 1, 0.9] },
  );
  const root = group([
    part(slab(2.5, 1.24, 0.26, 0.18), "#4a33c4", { position: [0, 0.62, -0.13], travel: [0, 0, -0.95] }),
    board,
    ...tapes,
    front,
    ...speakers,
    buttons,
    part(ring(0.8, 0.055, Math.PI), INK, { position: [0, 1.2, -0.05], scale: [1.25, 0.55, 1], travel: [0, 0.75, -0.95], creases: false }),
    part(cylinder(0.02, 0.025, 1.1, 8), "#d9d6ea", { position: [1.05, 1.75, -0.15], rotation: [0, 0, -0.35], travel: [0.3, 0.4, -0.95] }),
  ]);
  return defineObject(
    "boombox",
    root,
    {
      case: { node: front, side: -1, height: 0.3 },
      board: { node: board, side: 1, height: -0.7 },
      tape: { node: tapes[1], side: 1, height: 0.7 },
      buttons: { node: buttons, side: -1, height: 0.6 },
    },
    (time) => cones.forEach((cone) => cone.scale.setScalar(1 + Math.max(0, Math.sin(time * 11)) * 0.09)),
  );
}
