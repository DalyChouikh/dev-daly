/** Who is in the story, and what they wear. */
import * as THREE from "three";
import { INK } from "../../kit";
import { bead, createPerson, type Person } from "./body";
import { curls, quiff } from "./head";
import { bothSides, limb, loft, merged, moved, type Piece, stroke } from "./shapes";

const HOODIE = "#ff7b3d";
const HOODIE_TRIM = "#d9562a";
const HEADPHONES = "#2b2350";
const TEE = "#2f7df0";
const STRAP = "#ff9f2e";

const hood: Piece[] = [
  [moved(new THREE.TorusGeometry(0.108, 0.046, 12, 28), [0, 0.52, -0.018], [Math.PI / 2 - 0.22, 0, 0], [1.12, 1, 1]), HOODIE],
  [loft([[0.3, 0.03, 0.02, 0, -0.168], [0.34, 0.1, 0.045, 0, -0.168], [0.43, 0.14, 0.066, 0, -0.158], [0.51, 0.125, 0.06, 0, -0.136], [0.56, 0.06, 0.03, 0, -0.118]], 18), HOODIE],
  [stroke([[-0.1, 0.5, -0.2], [-0.05, 0.415, -0.236], [0, 0.39, -0.24], [0.05, 0.415, -0.236], [0.1, 0.5, -0.2]], 0.0065), INK, false],
];
const hoodieDetails: Piece[] = [
  [loft([[-0.055, 0.17, 0.135], [-0.05, 0.203, 0.166, 0, 0, 2.3], [0.022, 0.204, 0.165, 0, 0, 2.3], [0.032, 0.17, 0.13]], 24), HOODIE_TRIM],
  [stroke([[-0.128, 0.05, 0.135], [-0.1, 0.17, 0.158], [-0.07, 0.2, 0.166], [0.07, 0.2, 0.166], [0.1, 0.17, 0.158], [0.128, 0.05, 0.135]], 0.0075), INK, false],
  [stroke([[-0.042, 0.47, 0.132], [-0.05, 0.4, 0.158], [-0.047, 0.335, 0.166]], 0.0095), "#ffffff", false],
  [stroke([[0.042, 0.47, 0.132], [0.052, 0.41, 0.156], [0.05, 0.36, 0.166]], 0.0095), "#ffffff", false],
  bead([-0.047, 0.328, 0.167]),
  bead([0.05, 0.352, 0.167]),
];

function createHeadphones(): THREE.Group {
  const cups = bothSides((side) => {
    const tilt = Math.PI / 2 - side * 0.22;
    return [
      [moved(new THREE.CylinderGeometry(0.055, 0.055, 0.04, 20), [side * 0.142, 0.47, 0.092], [0, 0, tilt]), HEADPHONES],
      [moved(new THREE.CylinderGeometry(0.04, 0.04, 0.03, 20), [side * 0.166, 0.476, 0.092], [0, 0, tilt]), "#36d1c0"],
    ];
  });
  const band = limb([[-0.15, 0.51, 0.075], [-0.165, 0.565, -0.03], [-0.09, 0.59, -0.135], [0.09, 0.59, -0.135], [0.165, 0.565, -0.03], [0.15, 0.51, 0.075]], () => 0.0165, 8, 22);
  return merged([...cups, [band, HEADPHONES]]);
}

function createScrewdriver(): THREE.Group {
  const tool = merged([
    [moved(new THREE.CylinderGeometry(0.02, 0.024, 0.12, 12), [0, 0.06, 0]), "#ffc83d"],
    [moved(new THREE.CylinderGeometry(0.026, 0.026, 0.02, 12), [0, 0.005, 0]), "#ff3f3f"],
  ]);
  tool.position.set(0.095, -0.1, -0.152);
  tool.rotation.set(-0.3, 0, -0.22);
  return tool;
}

/** Daly at 16: an orange hoodie, headphones round his neck and a screwdriver in his back pocket. */
export function createDaly(): Person {
  const pockets = bothSides((side) => [[stroke([[side * 0.16, -0.085, -0.085], [side * 0.105, -0.095, -0.125], [side * 0.04, -0.09, -0.122]], 0.0065), INK, false]]);
  const person = createPerson({
    scale: 1,
    skin: "#e9ad82",
    blush: "#dd8a6a",
    iris: "#2b1612",
    hair: quiff("#33201b"),
    brows: "#2e1c18",
    browThickness: 0.0112,
    eyelidTilt: 0.08,
    top: HOODIE,
    sleeveCuff: HOODIE_TRIM,
    legs: { style: "trousers", colour: "#3b4a86", cuff: "#2b3768" },
    shoes: "#f4f1ff",
    laces: "#1f5fe0",
    torso: [...hoodieDetails, ...hood],
    hips: pockets,
  });
  person.rig.torso.add(createHeadphones());
  person.rig.hips.add(createScrewdriver());
  return person;
}

function createBackpack(): THREE.Group {
  const straps = bothSides((side) => [
    [limb([[side * 0.12, 0.1, -0.16], [side * 0.205, 0.11, 0], [side * 0.165, 0.24, 0.152], [side * 0.142, 0.4, 0.142], [side * 0.128, 0.5, 0.02], [side * 0.115, 0.44, -0.14]], () => 0.0215, 8, 26, 0.6), STRAP],
  ]);
  return merged([
    [loft([[-0.02, 0.1, 0.05, 0, -0.235], [0, 0.158, 0.088, 0, -0.235, 3], [0.18, 0.168, 0.1, 0, -0.235, 3], [0.38, 0.158, 0.088, 0, -0.232, 3], [0.46, 0.09, 0.05, 0, -0.22, 2.4], [0.475, 0.02, 0.02, 0, -0.215]], 22), "#ffc83d"],
    [loft([[0, 0.07, 0.03, 0, -0.33], [0.015, 0.118, 0.045, 0, -0.33, 3], [0.15, 0.118, 0.045, 0, -0.33, 3], [0.18, 0.08, 0.03, 0, -0.325]], 18), STRAP],
    [stroke([[-0.095, 0.125, -0.379], [0, 0.128, -0.383], [0.095, 0.125, -0.379]], 0.0065), INK, false],
    [stroke([[-0.14, 0.27, -0.3], [0, 0.3, -0.342], [0.14, 0.27, -0.3]], 0.0065), INK, false],
    [limb([[-0.05, 0.465, -0.225], [-0.04, 0.52, -0.23], [0.04, 0.52, -0.23], [0.05, 0.465, -0.225]], () => 0.011, 8, 12), "#e08a1e"],
    ...straps,
  ]);
}

const COVER = "#e8433a";
const PAPER = "#fff6e2";

function createOpenBook(): THREE.Group {
  const pages = bothSides((side) => [
    [moved(new THREE.BoxGeometry(0.17, 0.235, 0.012), [side * 0.083, 0, -0.012], [0, -side * 0.28, 0]), COVER],
    [moved(new THREE.BoxGeometry(0.155, 0.215, 0.022), [side * 0.079, 0, 0.004], [0, -side * 0.28, 0]), PAPER],
    ...Array.from({ length: 5 }, (_, i): Piece => {
      const y = 0.07 - i * 0.034;
      return [stroke([[side * 0.025, y, 0.02], [side * 0.13, y, 0.048]], 0.004), "#8f86a8", false];
    }),
  ]);
  const book = merged(pages);
  book.position.set(0, 0.27, 0.335);
  book.rotation.set(-0.95, Math.PI, 0, "YXZ");
  return book;
}

function createClosedBook(): THREE.Group {
  const book = merged([
    [new THREE.BoxGeometry(0.2, 0.27, 0.05), COVER],
    [moved(new THREE.BoxGeometry(0.19, 0.25, 0.036), [0.012, 0, 0]), PAPER],
    [moved(new THREE.BoxGeometry(0.1, 0.03, 0.052), [0, 0.06, 0]), "#ffc83d", false],
  ]);
  book.position.set(0.055, -0.275, 0.02);
  book.rotation.set(0.1, Math.PI / 2, 0);
  return book;
}

export interface Friend extends Person {
  openBook: THREE.Object3D;
  closedBook: THREE.Object3D;
}

/** His friend, 14: curls, a blue tee, a big backpack and a book he never puts down. */
export function createFriend(): Friend {
  const person = createPerson({
    scale: 0.9,
    skin: "#ffd0ab",
    blush: "#f59f8c",
    iris: "#2a2a4a",
    hair: curls("#2c2140", "#43325f"),
    brows: "#2c2140",
    browThickness: 0.0098,
    eyelidTilt: 0.07,
    top: TEE,
    legs: { style: "shorts", colour: "#5c7a4a" },
    shoes: "#ff5a45",
    laces: "#ffffff",
    watch: INK,
    torso: [
      [loft([[-0.065, 0.17, 0.135], [-0.06, 0.208, 0.17, 0, 0, 2.3], [0.03, 0.205, 0.163, 0, 0, 2.3], [0.06, 0.17, 0.13]], 24), TEE],
      [moved(new THREE.TorusGeometry(0.078, 0.014, 8, 24), [0, 0.533, 0], [Math.PI / 2 + 0.16, 0, 0]), "#ffffff"],
      [loft([[0.235, 0.18, 0.13, 0, 0.006], [0.24, 0.2125, 0.1625, 0, 0.006, 2.5], [0.3, 0.2175, 0.1615, 0, 0.004, 2.55], [0.305, 0.18, 0.13, 0, 0.006]], 26), "#ffffff", false],
    ],
  });
  const openBook = createOpenBook();
  const closedBook = createClosedBook();
  person.rig.torso.add(createBackpack(), openBook);
  person.rig.arms[0].fore.add(closedBook);
  return { ...person, openBook, closedBook };
}
