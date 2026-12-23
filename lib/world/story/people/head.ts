/** The head: one skull profile. Hair is cut from the same profile, so it always fits. */
import * as THREE from "three";
import type { Vec3 } from "../../catalogue";
import { group, INK } from "../../kit";
import { bothSides, egg, joint, limb, loft, merged, moved, type Piece, type Slice, sliceEdge, smoothSlices, stitch, stroke } from "./shapes";

const { clamp, lerp } = THREE.MathUtils;

const SKULL: readonly Slice[] = [
  [0, 0.07, 0.07, 0, 0.05, 2.2], [0.022, 0.135, 0.13, 0, 0.036, 2.4], [0.085, 0.19, 0.187, 0, 0.014, 2.6], [0.19, 0.213, 0.213, 0, 0, 2.6],
  [0.3, 0.222, 0.226, 0, -0.012, 2.4], [0.4, 0.206, 0.216, 0, -0.02, 2.3], [0.475, 0.145, 0.155, 0, -0.022, 2.1], [0.515, 0.03, 0.03, 0, -0.022, 2],
];
const RINGS = smoothSlices(SKULL, 6);

function onSkull(angle: number, height: number, outwards = 0): [number, number, number] {
  let i = 0;
  while (i < RINGS.length - 2 && RINGS[i + 1][0] < height) i++;
  const between = clamp((height - RINGS[i][0]) / (RINGS[i + 1][0] - RINGS[i][0]), 0, 1);
  const [, width, depth, x, z, squareness] = RINGS[i].map((value, c) => lerp(value, RINGS[i + 1][c], between));
  const [px, , pz] = sliceEdge([height, width, depth, x, z, squareness], angle, outwards);
  return [px, height, pz];
}

/** 1 at the face, 0 at the nape. */
const frontness = (angle: number) => (Math.cos(angle) + 1) / 2;

/** A cap of hair that starts at the hairline, given as a height for each angle. */
function hairCap(hairline: (angle: number) => number, thickness: number): THREE.BufferGeometry {
  const around = 40;
  const rows = 9;
  const loop = (at: (angle: number) => Vec3) => Array.from({ length: around }, (_, j) => at((-j / around) * Math.PI * 2));
  const crown = Array.from({ length: rows }, (_, row) => {
    const rise = Math.sin((((row + 1) / rows) * Math.PI) / 2);
    return loop((angle) => {
      const height = lerp(hairline(angle), 0.512, rise);
      const [x, , z] = onSkull(angle, Math.min(height, 0.505), thickness);
      return [x, height + thickness * rise, z];
    });
  });
  return stitch([loop((angle) => onSkull(angle, hairline(angle) + 0.004, -0.02)), loop((angle) => onSkull(angle, hairline(angle), thickness * 0.8)), ...crown]);
}

/** Short on the sides, with a loose quiff swept to one side. */
export function quiff(colour: string): Piece[] {
  const hairline = (angle: number) => {
    const temple = Math.abs(Math.atan2(Math.sin(angle), Math.cos(angle)));
    return lerp(0.13, 0.405, clamp(frontness(angle) * 1.25 - 0.04, 0, 1) ** 1.5) - 0.045 * Math.exp(-(((temple - 1.25) / 0.16) ** 2));
  };
  // x, z, length, lift, thickness, lean
  const locks = [
    [-0.13, 0.09, 0.09, 0.1, 0.062, 0.05], [-0.06, 0.1, 0.115, 0.135, 0.07, 0.06], [0.02, 0.1, 0.12, 0.155, 0.073, 0.065],
    [0.095, 0.085, 0.1, 0.135, 0.066, 0.06], [-0.1, -0.02, 0.09, 0.115, 0.068, 0.05], [-0.01, -0.03, 0.1, 0.145, 0.076, 0.055],
    [0.08, -0.03, 0.08, 0.125, 0.068, 0.055], [-0.06, -0.12, 0.05, 0.1, 0.07, 0.04], [0.04, -0.12, 0.05, 0.105, 0.07, 0.045],
  ];
  return [
    [hairCap(hairline, 0.016), colour],
    ...locks.map(([x, z, length, lift, thickness, lean]): Piece => {
      const root = 0.445 - Math.abs(x) * 0.28;
      const path: Vec3[] = [[x, root - 0.02, z], [x + lean * 0.3, root + lift * 0.72, z + length * 0.42], [x + lean, root + lift, z + length]];
      return [limb(path, (along) => thickness * (1 - 0.18 * along) * Math.sqrt(1 - clamp(along, 0, 0.999) ** 3.2), 12, 10, 0.72), colour];
    }),
  ];
}

interface Curl {
  centre: Vec3;
  radius: number;
  angle: number;
}

/** A small spiral pen line on a curl. */
function curlLine({ centre, radius, angle }: Curl): THREE.BufferGeometry {
  const out = new THREE.Vector3(Math.sin(angle), 0.35, Math.cos(angle)).normalize();
  const across = new THREE.Vector3(Math.cos(angle), 0, -Math.sin(angle));
  const up = out.clone().cross(across);
  const points = Array.from({ length: 7 }, (_, k): Vec3 => {
    const turn = 0.6 + k * 0.62;
    const reach = radius * (0.66 - k * 0.055);
    const point = new THREE.Vector3(...centre).addScaledVector(out, radius * 0.86).addScaledVector(across, Math.cos(turn) * reach).addScaledVector(up, Math.sin(turn) * reach);
    return [point.x, point.y, point.z];
  });
  return stroke(points, 0.0048);
}

/** A full head of curls in two close colours. */
export function curls(dark: string, light: string): Piece[] {
  const hairline = (angle: number, tightness: number) => lerp(0.1, 0.385, clamp(frontness(angle) * 1.2 - 0.02, 0, 1) ** tightness);
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const golden = Math.PI * (3 - Math.sqrt(5));
  const all: Curl[] = [];
  for (let i = 0; i < 46; i++) {
    const angle = i * golden;
    const height = lerp(0.12, 0.53, ((i + 0.5) / 46) ** 0.8);
    if (height < hairline(angle, 1.4) + 0.02) continue;
    const [x, , z] = onSkull(angle, Math.min(height, 0.49), 0.018 + 0.02 * random());
    all.push({ centre: [x, height + 0.02, z], radius: 0.05 + 0.026 * random(), angle });
  }
  const fringe = [[-0.13, 0.415, 0.17, 0.052], [-0.055, 0.405, 0.215, 0.05], [0.03, 0.42, 0.215, 0.056], [0.11, 0.41, 0.185, 0.05], [0.18, 0.37, 0.12, 0.048], [-0.19, 0.36, 0.11, 0.05]];
  fringe.forEach(([x, y, z, radius]) => all.push({ centre: [x, y, z], radius, angle: Math.atan2(x, z) }));
  return [
    [hairCap((angle) => hairline(angle, 1.4), 0.03), dark],
    ...all.map(({ centre, radius }, i): Piece => [moved(egg(radius, [1, 0.94, 1], 12), centre), i % 3 ? dark : light]),
    ...all.filter((_, i) => i % 2 === 0).map((curl): Piece => [curlLine(curl), INK, false]),
  ];
}

export interface HeadLook {
  skin: string;
  blush: string;
  iris: string;
  hair: Piece[];
  brows: string;
  browThickness: number;
  /** Tilts the eyelids. More looks gentler. */
  eyelidTilt: number;
}

interface Eye {
  side: -1 | 1;
  pupil: THREE.Object3D;
  /** Holds the eyelid and squashes it to the shape of the eye. */
  socket: THREE.Object3D;
  lid: THREE.Object3D;
  brow: THREE.Object3D;
}

export interface Head {
  node: THREE.Group;
  eyes: Eye[];
  smile: THREE.Object3D;
  mouth: THREE.Object3D;
  eyelidTilt: number;
}

const EYELID_EDGE: Vec3[] = [[-0.0535, 0, 0.004], [-0.038, 0, 0.0385], [0, 0, 0.0545], [0.038, 0, 0.0385], [0.0535, 0, 0.004]];

function createEye(side: -1 | 1, look: HeadLook): Eye & { node: THREE.Object3D } {
  const pupil = merged([[egg(0.0275, [0.9, 1.14, 0.46]), look.iris, false], [moved(egg(0.0078, [1, 1, 0.6], 8), [0.009, 0.013, 0.0115]), "#ffffff", false]]);
  pupil.position.set(0, -0.002, 0.0165);
  const lid = merged([[new THREE.SphereGeometry(0.0535, 22, 10, 0, Math.PI * 2, 0, Math.PI / 2), look.skin, false], [stroke(EYELID_EDGE, 0.0072), INK, false]]);
  const socket = group([lid], { scale: [0.86, 1.15, 0.48] });
  const browPath: Vec3[] = [[-0.046 * side, 0, 0.004], [0.004 * side, 0.019, 0.01], [0.056 * side, 0.004, -0.008]];
  const brow = merged([[limb(browPath, (along) => look.browThickness * (1 - 0.62 * along) * Math.min(1, 0.6 + along * 4), 8, 10, 0.75), look.brows]]);
  brow.position.set(side * 0.004, 0.088, 0.016);
  const node = group([merged([[egg(0.05, [0.84, 1.14, 0.42], 20), "#ffffff"]]), pupil, socket, brow], { position: [side * 0.08, 0.262, 0.197], rotation: [-0.04, side * 0.25, 0] });
  return { node, side, pupil, socket, lid, brow };
}

/** The lower half of an egg, for an open mouth and its teeth. */
const halfMoon = (radius: number, scale: Vec3, y: number, z: number) =>
  moved(new THREE.SphereGeometry(radius, 20, 9, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), [0.004, y, z], [0.1, 0, 0], scale);

export function createHead(look: HeadLook, position: Vec3): Head {
  const ears = bothSides((side) => [
    [moved(egg(0.052, [0.5, 1, 0.8]), [side * 0.222, 0.215, -0.02], [0, side * 0.35, 0]), look.skin],
    [stroke([[side * 0.247, 0.243, -0.008], [side * 0.254, 0.222, 0.008], [side * 0.247, 0.196, 0]], 0.005), INK, false],
  ]);
  const nose: Piece[] = [
    [limb([[0, 0.258, 0.208], [0, 0.215, 0.232], [0, 0.189, 0.229]], (along) => (0.0095 + 0.0165 * along ** 1.3) * Math.sqrt(1 - clamp(along, 0, 0.98) ** 9), 12, 10, 1.15), look.skin],
    [stroke([[-0.017, 0.174, 0.226], [0, 0.166, 0.238], [0.019, 0.176, 0.226]], 0.005), INK, false],
  ];
  const smile = merged([
    [stroke([[-0.062, 0.118, 0.199], [-0.028, 0.096, 0.213], [0.02, 0.095, 0.213], [0.07, 0.124, 0.193]], 0.0088), INK, false],
    [stroke([[0.062, 0.133, 0.194], [0.074, 0.125, 0.188], [0.077, 0.113, 0.186]], 0.0058), INK, false],
  ]);
  const mouth = merged([
    [halfMoon(0.052, [1.08, 1, 0.36], 0.124, 0.196), "#7a1f33"],
    [moved(new THREE.CylinderGeometry(0.052, 0.052, 0.008, 20), [0.004, 0.124, 0.196], [0.1, 0, 0], [1.08, 1, 0.36]), "#7a1f33", false],
    [moved(egg(0.026, [1.1, 0.5, 0.34]), [0.004, 0.0865, 0.2025]), "#ff7d86", false],
    [halfMoon(0.0445, [1.06, 0.34, 0.42], 0.123, 0.1985), "#ffffff", false],
  ]);
  const cheeks = merged(bothSides((side) => [[moved(egg(0.027, [1.1, 0.62, 0.14]), [side * 0.142, 0.165, 0.168], [0, side * 0.66, 0]), look.blush, false]]));
  const eyes = ([-1, 1] as const).map((side) => createEye(side, look));
  const node = joint([[loft(SKULL, 30, 4), look.skin], ...ears, ...nose, ...look.hair], position, [...eyes.map((eye) => eye.node), smile, mouth, cheeks]);
  return { node, eyes, smile, mouth, eyelidTilt: look.eyelidTilt };
}
