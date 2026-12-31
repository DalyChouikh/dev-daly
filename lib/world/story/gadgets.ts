/** The things Daly took apart as a kid: a TV remote, a phone and an old desktop. */
import * as THREE from "three";
import type { Vec3 } from "../catalogue";
import { box, createOpening, cylinder, FACING, group, type Hole, INK, type Opening, paint, panel, part, picture, slab, wire } from "../kit";

export const BEIGE = "#eadfbe";
export const DARK_BEIGE = "#d3c69f";
const CIRCUIT_GREEN = "#19a866";
const SIDEWAYS: Vec3 = [0, 0, Math.PI / 2];

/** Something that can come apart. */
export interface Gadget {
  root: THREE.Group;
  open: Opening;
  animate?: (time: number) => void;
}

/** A remote whose red button can be pressed. */
export interface Remote extends Gadget {
  power: THREE.Group;
  /** Invisible, and larger than the button, so a finger finds it too. */
  powerArea: THREE.Mesh;
}

function gadget(root: THREE.Group, animate?: (time: number) => void): Gadget {
  return { root, open: createOpening(root), animate };
}

/** Places a grid of keys, row by row. */
function keypad(rows: number, columns: number, at: (row: number, column: number) => Hole): Hole[] {
  return Array.from({ length: rows * columns }, (_, i) => at(Math.floor(i / columns), i % columns));
}

export function createRemote(): Remote {
  const digits = keypad(4, 3, (row, column) => [-0.3 + column * 0.3, 0.42 - row * 0.29, 0.2, 0.17, 0.07]);
  const wheel: Hole = [0, -1.13, 0.52, 0.52, 0.26];
  const power: Hole = [-0.3, 1.42, 0.22, 0.22, 0.11];
  const coloured: [Hole, string][] = [
    [[0, 0.8, 0.2, 0.17, 0.07], "#ff5a45"],
    [[0.3, 0.8, 0.2, 0.17, 0.07], "#36c275"],
    [[-0.3, 0.8, 0.2, 0.17, 0.07], "#ffc83d"],
  ];
  const keys: [Hole, string][] = [...digits.map((key): [Hole, string] => [key, "#f4f1ff"]), [wheel, "#e9e6f5"], ...coloured];
  const holes = [...keys.map(([hole]) => hole), power];

  const rubber = part(slab(0.98, 3.3, 0.07, 0.2), "#b9b6cf", { position: [0, 0, 0.03], travel: [0, 0, 0.75] });
  const key = ([x, y, width, height, radius]: Hole, colour: string) =>
    part(slab(width * 0.84, height * 0.84, 0.24, radius * 0.84), colour, { position: [x, y, 0.14] });
  const powerArea = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.56, 0.3), new THREE.MeshBasicMaterial({ visible: false }));
  const powerKey = group([key(power, "#ff3f3f")]);
  powerArea.position.set(power[0], power[1], 0.2);
  rubber.add(...keys.map(([hole, colour]) => key(hole, colour)), powerKey, powerArea);
  rubber.add(part(cylinder(0.08, 0.08, 0.3, 16), "#8f8ba8", { position: [0, -1.13, 0.16], rotation: FACING }));

  const board = part(slab(0.98, 3.35, 0.06, 0.1), CIRCUIT_GREEN, { position: [0, 0, -0.03], travel: [0, 0, 0.02] });
  const chips: [number, number, number, number][] = [[0, 0.3, 0.42, 0.42], [-0.25, -0.6, 0.24, 0.16], [0.24, -0.55, 0.18, 0.3], [0.2, 1.1, 0.2, 0.12]];
  chips.forEach(([x, y, width, height]) => board.add(part(box(width, height, 0.08), INK, { position: [x, y, 0.07], creases: false })));
  const capacitors: [number, number][] = [[-0.3, 0.9], [-0.3, 0.7], [0.32, 0.75]];
  capacitors.forEach(([x, y]) => board.add(part(cylinder(0.05, 0.05, 0.14, 12), "#ffc83d", { position: [x, y, 0.09], rotation: FACING })));
  for (let i = 0; i < 7; i++) board.add(part(box(0.03, 0.5, 0.01), "#7fe0ae", { position: [-0.38 + i * 0.12, -1.2, 0.036], outline: false, creases: false }));

  const battery = (x: number, spin: number) =>
    group(
      [
        part(cylinder(0.15, 0.15, 0.72), "#2c2747", { position: [0, -0.1, 0] }),
        part(cylinder(0.152, 0.152, 0.26), "#ff9b2f", { position: [0, 0.39, 0] }),
        part(cylinder(0.05, 0.05, 0.07, 14), "#d9d6ea", { position: [0, 0.55, 0] }),
      ],
      { position: [x, -1, -0.1], rotation: [0, 0, spin], travel: [x * 1.6, -0.35, -0.62], turn: [0.3, 0, x * 2.2] },
    );

  const remote = gadget(
    group([
      part(panel("remote front", 1.15, 3.7, 0.2, 0.3, holes), "#3d3860", { position: [0, 0, 0.12], travel: [0, 0, 1.75] }),
      rubber,
      board,
      battery(-0.2, 0),
      battery(0.2, Math.PI),
      part(panel("remote back", 1.15, 3.7, 0.2, 0.3, [[0, -1, 0.8, 1.35, 0.06]]), "#322d52", { position: [0, 0, -0.14], travel: [0, 0, -1.25] }),
      part(slab(0.78, 1.32, 0.06, 0.06), "#4a4474", { position: [0, -1, -0.23], travel: [0.3, -0.5, -2.05], turn: [0.35, 0, 0.2] }),
      part(cylinder(0.1, 0.1, 0.1, 16), "#ff5a78", { position: [0, 1.86, 0], travel: [0, 0.35, 0] }),
    ]),
  );
  return { ...remote, power: powerKey, powerArea };
}

export function createOldPhone(): Gadget {
  const keys = keypad(4, 3, (row, column) => [-0.4 + column * 0.4, -0.45 - row * 0.3, 0.32, 0.2, 0.09]);
  const menuKey: Hole = [0, -0.06, 0.6, 0.26, 0.13];
  const window: Hole = [0, 0.82, 1.08, 0.86, 0.06];
  const earpiece: Hole = [0, 1.5, 0.44, 0.07, 0.03];
  const symbols = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "*", "0", "#"];

  const pad = part(slab(1.25, 1.75, 0.06, 0.12), "#dfe6ff", { position: [0, -0.7, 0.05], travel: [0, -0.1, 0.95] });
  keys.forEach(([x, y, width, height, radius], i) => {
    const symbol = paint(64, 64, (g) => {
      g.fillStyle = INK;
      g.font = "700 52px sans-serif";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(symbols[i], 32, 36);
    });
    pad.add(
      part(slab(width * 0.88, height * 0.86, 0.22, radius), "#ffffff", { position: [x, y + 0.7, 0.13] }),
      picture(0.16, 0.16, symbol, { position: [x, y + 0.7, 0.246], transparent: true }),
    );
  });
  pad.add(part(slab(0.52, 0.22, 0.22, 0.11), "#ffc83d", { position: [0, 0.64, 0.13] }));

  const screen = paint(204, 160, (g) => {
    g.fillStyle = "#b8d977";
    g.fillRect(0, 0, 204, 160);
    g.fillStyle = "#26401d";
    for (let bar = 0; bar < 4; bar++) g.fillRect(12 + bar * 7, 32 - bar * 6, 5, 6 + bar * 6);
    g.fillRect(168, 16, 24, 14);
    g.font = "700 40px monospace";
    g.textAlign = "center";
    g.fillText("MENU", 102, 104);
    g.fillRect(40, 128, 124, 5);
  });
  const board = part(slab(1.25, 2.9, 0.06, 0.1), CIRCUIT_GREEN, { position: [0, -0.05, -0.02], travel: [0, 0, 0] });
  const chips: [number, number, number, number][] = [[0, 0.75, 0.5, 0.4], [-0.35, 0.1, 0.3, 0.3], [0.32, 0.12, 0.26, 0.4], [0, -0.8, 0.7, 0.3]];
  chips.forEach(([x, y, width, height], i) =>
    board.add(part(box(width, height, 0.08), i % 2 ? "#d9d6ea" : INK, { position: [x, y, 0.07], creases: i % 2 === 1 })),
  );
  board.add(part(cylinder(0.16, 0.16, 0.12, 18), "#ffc83d", { position: [0.4, -1.2, 0.08], rotation: FACING }));

  return gadget(
    group([
      part(panel("phone front", 1.55, 3.45, 0.24, 0.42, [...keys, menuKey, window, earpiece]), "#3a5cff", { position: [0, 0, 0.13], travel: [0, 0, 2] }),
      pad,
      group([part(slab(1.16, 0.95, 0.08, 0.05), "#2c2747"), picture(1.02, 0.8, screen, { position: [0, 0, 0.045] })], {
        position: [0, 0.82, 0.08],
        travel: [0, 0.35, 0.95],
      }),
      board,
      group([part(slab(1.05, 1.5, 0.2, 0.08), "#d9d6ea"), part(slab(1.06, 0.5, 0.21, 0.02), "#ff5a45", { position: [0, 0.2, 0] })], {
        position: [0, -0.4, -0.13],
        travel: [0, -0.1, -0.85],
        turn: [0, 0, 0.12],
      }),
      part(slab(0.42, 0.3, 0.03, 0.05), "#ffc83d", { position: [0.1, 0.9, -0.1], travel: [0.85, 0.6, -0.45], turn: [0.4, 0.3, 0.5] }),
      part(slab(1.55, 3.45, 0.2, 0.42), "#2a45d8", { position: [0, 0, -0.19], travel: [0, 0, -1.75] }),
      part(cylinder(0.1, 0.13, 0.55, 18), "#2a45d8", { position: [0.5, 1.9, -0.08], travel: [0.2, 0.55, -0.2] }),
    ]),
  );
}

export function createTower(): Gadget {
  const blades = group(
    Array.from({ length: 6 }, (_, i) => {
      const angle = (i * Math.PI) / 3;
      return part(box(0.05, 0.36, 0.17), "#ff7b3d", {
        rotation: [angle, 0, 0],
        position: [0.08, Math.cos(angle) * 0.24, Math.sin(angle) * 0.24],
        outline: false,
      });
    }),
    { position: [0.06, 0, 0] },
  );
  const fan = group(
    [
      part(cylinder(0.52, 0.52, 0.2, 30), "#4b4a72", { rotation: SIDEWAYS }),
      blades,
      part(cylinder(0.12, 0.12, 0.26, 18), "#ffc83d", { rotation: SIDEWAYS, position: [0.04, 0, 0] }),
    ],
    { position: [-0.18, 0.15, -0.15], travel: [1.5, 0.1, 0] },
  );
  const board = part(box(0.08, 2.1, 2.2), CIRCUIT_GREEN, { position: [-0.55, 0.05, -0.2], travel: [0.12, 0, 0] });
  [-0.8, -0.45].forEach((y) => board.add(part(box(0.12, 0.12, 1.5), "#f4f1ff", { position: [0.1, y, 0] })));
  const memory = ["#3a5cff", "#7c5cff"].map((colour, i) =>
    part(box(0.5, 1, 0.08), colour, {
      position: [-0.25, 0.25, 0.6 + i * 0.18],
      travel: [1 + i * 0.35, 0.75 + i * 0.25, 0.35],
      turn: [0, 0, -0.25 - i * 0.15],
    }),
  );
  const cables = ["#ff3f3f", "#ffc83d", INK].map((colour, i) =>
    part(wire([[0.3, -0.3, 0.4], [0.5, -0.7, 0.7 + i * 0.1], [0.3, -1.1 - i * 0.1, 0.9 + i * 0.12]], 16, 0.045, 7), colour, { creases: false }),
  );
  const powerSupply = group(
    [part(box(1.1, 0.75, 1), "#8f8ba8"), part(cylinder(0.28, 0.28, 0.06, 24), INK, { position: [0.56, 0, 0], rotation: SIDEWAYS }), ...cables],
    { position: [0, 1, -0.95], travel: [0.85, 1.15, -0.75], turn: [0.1, 0, 0.1] },
  );
  const discDrive = group([part(box(1.05, 0.32, 1.2), "#d9d6ea"), part(slab(1, 0.24, 0.06, 0.03), BEIGE, { position: [0, 0, 0.62] })], {
    position: [0, 1.15, 0.75],
    travel: [0.35, 0.3, 1.9],
  });
  const hardDrive = group([part(box(0.8, 0.26, 1), "#5a5680"), part(cylinder(0.34, 0.34, 0.05, 26), "#e9e6f5", { position: [0, 0.14, 0.05] })], {
    position: [0, 0.3, 0.9],
    travel: [1.25, -0.75, 1],
    turn: [0.1, 0.3, 0],
  });
  const front = group(
    [
      part(slab(1.5, 3.2, 0.16, 0.07), BEIGE),
      part(slab(1.12, 0.32, 0.06, 0.03), DARK_BEIGE, { position: [0, 1.2, 0.1] }),
      part(slab(1.12, 0.32, 0.06, 0.03), DARK_BEIGE, { position: [0, 0.8, 0.1] }),
      part(slab(0.7, 0.05, 0.08, 0.02), INK, { position: [0, 0.35, 0.1] }),
      part(cylinder(0.15, 0.15, 0.1, 22), "#36c275", { position: [0.4, -0.15, 0.1], rotation: FACING }),
      ...Array.from({ length: 5 }, (_, i) => part(slab(0.9, 0.06, 0.05, 0.03), DARK_BEIGE, { position: [0, -0.75 - i * 0.15, 0.09], creases: false })),
    ],
    { position: [0, 0, 1.56], travel: [-0.1, 0, 1.25], turn: [0, -0.35, 0] },
  );
  return gadget(
    group([
      part(box(0.08, 3.2, 3), DARK_BEIGE, { position: [-0.71, 0, 0] }),
      part(box(1.5, 0.08, 3), DARK_BEIGE, { position: [0, -1.56, 0] }),
      part(box(1.5, 3.2, 0.08), DARK_BEIGE, { position: [0, 0, -1.5] }),
      part(box(1.5, 0.08, 3), BEIGE, { position: [0, 1.56, 0], travel: [0, 1.3, -0.2], turn: [0, 0, 0.2] }),
      board,
      fan,
      ...memory,
      powerSupply,
      discDrive,
      hardDrive,
      front,
      part(box(0.08, 3.2, 3), BEIGE, { position: [0.71, 0, 0], travel: [2.7, 0.15, 0.2], turn: [0, 0.5, -0.12] }),
    ]),
    (time) => {
      blades.rotation.x = time * 7;
    },
  );
}
