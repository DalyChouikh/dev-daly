/** Soft shapes for characters. Everything on one joint is merged, so a joint costs two draws: colour and ink. */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Vec3 } from "../../catalogue";
import { paintedMaterial, part } from "../../kit";

const { clamp } = THREE.MathUtils;
const TURN = Math.PI * 2;

/** One slice of a body: height, half width, half depth, then optional shift x, shift z and squareness (2 is an ellipse). */
export type Slice = readonly [number, number, number, number?, number?, number?];
type FullSlice = [number, number, number, number, number, number];
const SLICE_DEFAULTS: FullSlice = [0, 0, 0, 0, 0, 2];

/** A shape and its colour. `false` leaves out the ink outline, for small details. */
export type Piece = readonly [THREE.BufferGeometry, string, false?];

function smooth(before: number, from: number, to: number, after: number, t: number): number {
  return 0.5 * (2 * from + (to - before) * t + (2 * before - 5 * from + 4 * to - after) * t * t + (3 * from - before - 3 * to + after) * t * t * t);
}

/** Adds slices in between, so a few numbers describe a rounded body. */
export function smoothSlices(slices: readonly Slice[], steps: number): FullSlice[] {
  const full = slices.map((slice) => SLICE_DEFAULTS.map((fallback, i) => slice[i] ?? fallback) as FullSlice);
  const at = (index: number) => full[clamp(index, 0, full.length - 1)];
  const result: FullSlice[] = [];
  for (let i = 0; i < full.length - 1; i++) {
    for (let step = 0; step < steps; step++) {
      result.push(SLICE_DEFAULTS.map((_, c) => smooth(at(i - 1)[c], at(i)[c], at(i + 1)[c], at(i + 2)[c], step / steps)) as FullSlice);
    }
  }
  return [...result, full[full.length - 1]];
}

/** A point on the edge of a slice. Zero is the front, a quarter turn is the character's left. */
export function sliceEdge([y, width, depth, shiftX, shiftZ, squareness]: FullSlice, angle: number, outwards = 0): Vec3 {
  const round = (value: number) => Math.sign(value) * Math.abs(value) ** (2 / squareness);
  return [
    shiftX + (Math.max(width, 1e-4) + outwards) * round(Math.sin(angle)),
    y,
    shiftZ + (Math.max(depth, 1e-4) + outwards) * round(Math.cos(angle)),
  ];
}

/** Joins loops of points into a closed skin. */
export function stitch(loops: readonly (readonly Vec3[])[]): THREE.BufferGeometry {
  const around = loops[0].length;
  const positions = loops.flat(2) as number[];
  const faces: number[] = [];
  for (let row = 0; row < loops.length - 1; row++) {
    for (let j = 0; j < around; j++) {
      const a = row * around + j;
      const b = row * around + ((j + 1) % around);
      faces.push(a, a + around, b, b, a + around, b + around);
    }
  }
  [0, loops.length - 1].forEach((row) => {
    const centre = positions.length / 3;
    const sum = [0, 1, 2].map((axis) => loops[row].reduce((total, point) => total + point[axis] / around, 0));
    positions.push(...sum);
    for (let j = 0; j < around; j++) {
      const a = row * around + j;
      const b = row * around + ((j + 1) % around);
      faces.push(...(row ? [a, centre, b] : [a, b, centre]));
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  return geometry;
}

/** A rounded body from a stack of slices. */
export function loft(slices: readonly Slice[], around = 18, steps = 3): THREE.BufferGeometry {
  return stitch(smoothSlices(slices, steps).map((slice) => Array.from({ length: around }, (_, j) => sliceEdge(slice, (-j / around) * TURN))));
}

/** A tube along a curve whose thickness changes: fingers, straps and locks of hair. */
export function limb(points: readonly Vec3[], thickness: (along: number) => number, around = 10, steps = 10, flatness = 1): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points.map((point) => new THREE.Vector3(...point)));
  const frames = curve.computeFrenetFrames(steps);
  const loops = Array.from({ length: steps + 1 }, (_, i) => {
    const along = i / steps;
    const centre = curve.getPointAt(along);
    const radius = Math.max(1e-4, thickness(along));
    return Array.from({ length: around }, (_, j): Vec3 => {
      const angle = (-j / around) * TURN;
      const point = centre.clone().addScaledVector(frames.normals[i], Math.cos(angle) * radius).addScaledVector(frames.binormals[i], Math.sin(angle) * radius * flatness);
      return [point.x, point.y, point.z];
    });
  });
  return stitch(loops);
}

/** Thickness of a rod with a rounded tip. */
export const roundTip = (radius: number, taper: number, sharpness = 8) => (along: number) =>
  radius * (1 - taper * along) * Math.sqrt(1 - clamp(along, 0, 0.995) ** sharpness);

/** A pen line that swells in the middle. */
export const stroke = (points: readonly Vec3[], thickness = 0.0075): THREE.BufferGeometry =>
  limb(points, (along) => thickness * (0.55 + 0.45 * Math.sin(Math.PI * clamp(along, 0.12, 0.88))), 5, 12);

export function egg(radius: number, scale: Vec3 = [1, 1, 1], segments = 16): THREE.BufferGeometry {
  return new THREE.SphereGeometry(radius, segments, Math.round(segments * 0.75)).scale(...scale);
}

/** Moves a shape before it is merged. */
export function moved(shape: THREE.BufferGeometry, position: Vec3, rotation: Vec3 = [0, 0, 0], scale: Vec3 = [1, 1, 1]): THREE.BufferGeometry {
  const matrix = new THREE.Matrix4().compose(new THREE.Vector3(...position), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rotation)), new THREE.Vector3(...scale));
  return shape.clone().applyMatrix4(matrix);
}

/** Mirrors a list of pieces to both sides. -1 is the character's right. */
export const bothSides = (create: (side: -1 | 1) => Piece[]): Piece[] => [...create(-1), ...create(1)];

function painted([shape, colour]: Piece): THREE.BufferGeometry {
  const geometry = shape.index ? shape.toNonIndexed() : shape.clone();
  Object.keys(geometry.attributes).forEach((name) => {
    if (name !== "position" && name !== "normal") geometry.deleteAttribute(name);
  });
  const { r, g, b } = new THREE.Color(colour);
  const colours = Array.from({ length: geometry.getAttribute("position").count }, () => [r, g, b]).flat();
  return geometry.setAttribute("color", new THREE.Float32BufferAttribute(colours, 3));
}

/** Merges pieces into one mesh for everything inked and one for the small details. */
export function merged(pieces: readonly Piece[]): THREE.Group {
  const node = new THREE.Group();
  const inked = pieces.filter(([, , ink]) => ink !== false);
  const details = pieces.filter(([, , ink]) => ink === false);
  if (inked.length) node.add(part(mergeGeometries(inked.map(painted)), paintedMaterial, { creases: false }));
  if (details.length) node.add(part(mergeGeometries(details.map(painted)), paintedMaterial, { creases: false, outline: false, castShadow: false }));
  return node;
}

/** A merged piece that turns around its own origin, with further joints attached to it. */
export function joint(pieces: readonly Piece[], position: Vec3, children: readonly THREE.Object3D[] = []): THREE.Group {
  const node = merged(pieces);
  node.position.set(...position);
  node.rotation.order = "YXZ";
  children.forEach((child) => node.add(child));
  return node;
}
