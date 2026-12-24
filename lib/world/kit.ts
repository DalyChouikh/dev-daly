/**
 * The drawing kit: flat colours, an uneven ink outline and drawn creases.
 * Every object in the world is built from these few helpers.
 */
import * as THREE from "three";
import { LineMaterial } from "three/examples/jsm/lines/LineMaterial.js";
import { LineSegments2 } from "three/examples/jsm/lines/LineSegments2.js";
import { LineSegmentsGeometry } from "three/examples/jsm/lines/LineSegmentsGeometry.js";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Vec3 } from "./catalogue";

/** The one dark colour used for outlines, text and shadows. */
export const INK = "#17122b";

/** Quarter turn that lays a cylinder on its side, facing the viewer. */
export const FACING: Vec3 = [Math.PI / 2, 0, 0];

let displayFont = "sans-serif";

/** Canvas textures cannot read CSS variables, so the page passes its font family in. */
export function setDisplayFont(family: string): void {
  displayFont = family;
}

/** A canvas font string in the site's display typeface. */
export function inkFont(size: number): string {
  return `700 ${size}px ${displayFont}, sans-serif`;
}

// ---------------------------------------------------------------- materials

const shadeSteps = new THREE.DataTexture(new Uint8Array([120, 205, 255]), 3, 1, THREE.RedFormat);
shadeSteps.minFilter = shadeSteps.magFilter = THREE.NearestFilter;
shadeSteps.needsUpdate = true;

const flatColours = new Map<string, THREE.MeshToonMaterial>();

/** Flat colour with three hard steps of shade. Materials are shared per colour. */
export function flat(colour: string): THREE.MeshToonMaterial {
  let material = flatColours.get(colour);
  if (!material) {
    material = new THREE.MeshToonMaterial({ color: colour, gradientMap: shadeSteps });
    flatColours.set(colour, material);
  }
  return material;
}

/** The same three steps of shade on a painted pattern. */
export const patterned = (map: THREE.Texture): THREE.MeshToonMaterial => new THREE.MeshToonMaterial({ map, gradientMap: shadeSteps });

/** Same shading as `flat`, coloured per vertex so merged shapes need a single draw. */
export const paintedMaterial = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: shadeSteps });

/**
 * Draws the back of a shape slightly larger, in ink. The width wobbles like a pen line.
 * Growing can turn a very thin triangle around, for example between the key holes of the remote.
 * It would show as a stray line across the front, so turned triangles are left out.
 */
export const outlineMaterial = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  uniforms: {
    resolution: { value: new THREE.Vector2(1440, 900) },
    width: { value: 3.4 },
    time: { value: 0 },
    ink: { value: new THREE.Color(INK) },
  },
  vertexShader: `
uniform vec2 resolution;
uniform float width, time;
varying vec3 seen;
float hash(vec3 p) { return fract(sin(dot(p, vec3(12.9, 78.2, 37.7))) * 43758.5); }
void main() {
  vec4 view = modelViewMatrix * vec4(position, 1.);
  seen = view.xyz;
  vec4 clip = projectionMatrix * view;
  vec2 away = (projectionMatrix * vec4(normalize(normalMatrix * normal), 0.)).xy;
  float size = length(away);
  away = size > .0001 ? away / size : vec2(0.);
  float distanceScale = clamp(9. / max(.1, -view.z), .42, 1.35);
  float wobble = .78 + .5 * hash(floor(position * 5.) + floor(time * 7.));
  clip.xy += away * width * distanceScale * wobble * 2. / resolution * clip.w;
  gl_Position = clip;
}`,
  fragmentShader: `
uniform vec3 ink;
varying vec3 seen;
void main() {
  if (dot(cross(dFdx(seen), dFdy(seen)), seen) > 0.) discard;
  gl_FragColor = vec4(ink, 1.);
#include <colorspace_fragment>
}`,
});

/** Thin lines drawn along the hard edges of a shape. */
export const creaseMaterial = new LineMaterial({ color: INK, linewidth: 2 });

/** Sets the pen for the next render, which may be the page or the small monitor. */
export function setPen(width: number, height: number, outline: number, crease: number, time: number): void {
  outlineMaterial.uniforms.resolution.value.set(width, height);
  outlineMaterial.uniforms.width.value = outline;
  outlineMaterial.uniforms.time.value = time;
  creaseMaterial.linewidth = crease;
}

// ---------------------------------------------------------------- opening objects

interface Motion {
  /** How far the part travels when its object opens. */
  travel: Vec3;
  /** How far it turns. */
  turn: Vec3;
  /** How much it grows (1 keeps its size). */
  grow: number;
}

const motions = new WeakMap<THREE.Object3D, Motion>();
const STILL: Vec3 = [0, 0, 0];

/** Moves an object's parts between closed (0) and fully open (1). */
export type Opening = (amount: number) => void;

/** Collects the moving parts of an object, so it can come apart one piece after the other. */
export function createOpening(root: THREE.Object3D): Opening {
  const parts: { node: THREE.Object3D; motion: Motion; position: THREE.Vector3; rotation: THREE.Euler; scale: number }[] = [];
  root.traverse((node) => {
    const motion = motions.get(node);
    if (motion) parts.push({ node, motion, position: node.position.clone(), rotation: node.rotation.clone(), scale: node.scale.x });
  });
  return (amount) => {
    parts.forEach(({ node, motion, position, rotation, scale }, index) => {
      const delay = (index / parts.length) * 0.35;
      const t = THREE.MathUtils.clamp((amount - delay) / 0.65, 0, 1);
      const eased = t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
      const { travel, turn, grow } = motion;
      node.position.set(position.x + travel[0] * eased, position.y + travel[1] * eased, position.z + travel[2] * eased);
      node.rotation.set(rotation.x + turn[0] * eased, rotation.y + turn[1] * eased, rotation.z + turn[2] * eased);
      if (grow !== 1) node.scale.setScalar(scale * (1 + (grow - 1) * eased));
    });
  };
}

// ---------------------------------------------------------------- building blocks

interface Placement {
  position?: Vec3;
  rotation?: Vec3;
  scale?: number | Vec3;
  name?: string;
  travel?: Vec3;
  turn?: Vec3;
  grow?: number;
}

function place(node: THREE.Object3D, { position, rotation, scale, name, travel, turn, grow }: Placement): void {
  if (position) node.position.set(...position);
  if (rotation) node.rotation.set(...rotation);
  if (typeof scale === "number") node.scale.setScalar(scale);
  else if (scale) node.scale.set(...scale);
  if (name) node.name = name;
  if (travel || turn || grow) motions.set(node, { travel: travel ?? STILL, turn: turn ?? STILL, grow: grow ?? 1 });
}

interface PartOptions extends Placement {
  children?: THREE.Object3D[];
  outline?: boolean;
  creases?: boolean;
  castShadow?: boolean;
}

const outlineShapes = new Map<THREE.BufferGeometry, THREE.BufferGeometry>();
const creaseShapes = new Map<THREE.BufferGeometry, LineSegmentsGeometry>();
const CREASE_ANGLE = 32;

function outlineShape(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  let shape = outlineShapes.get(geometry);
  if (!shape) {
    const bare = new THREE.BufferGeometry();
    bare.setAttribute("position", geometry.getAttribute("position").clone());
    if (geometry.index) bare.setIndex(geometry.index.clone());
    shape = mergeVertices(bare, 1e-3);
    shape.computeVertexNormals();
    outlineShapes.set(geometry, shape);
  }
  return shape;
}

function creaseShape(geometry: THREE.BufferGeometry): LineSegmentsGeometry {
  let shape = creaseShapes.get(geometry);
  if (!shape) {
    shape = new LineSegmentsGeometry().fromEdgesGeometry(new THREE.EdgesGeometry(geometry, CREASE_ANGLE));
    creaseShapes.set(geometry, shape);
  }
  return shape;
}

/** The box around an object's solid pieces. Ink lines are left out, because their helper shapes are much bigger than they look. */
export function boundsOf(root: THREE.Object3D, into = new THREE.Box3()): THREE.Box3 {
  const piece = new THREE.Box3();
  into.makeEmpty();
  root.updateWorldMatrix(true, true);
  root.traverse((node) => {
    if (!(node instanceof THREE.Mesh) || node instanceof LineSegments2 || node.material === outlineMaterial) return;
    const geometry: THREE.BufferGeometry = node.geometry;
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    if (geometry.boundingBox) into.union(piece.copy(geometry.boundingBox).applyMatrix4(node.matrixWorld));
  });
  return into;
}

/** One solid piece with its ink. `travel`, `turn` and `grow` say what it does when its object opens. */
export function part(geometry: THREE.BufferGeometry, paint: string | THREE.Material, options: PartOptions = {}): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, typeof paint === "string" ? flat(paint) : paint);
  mesh.castShadow = options.castShadow ?? true;
  mesh.receiveShadow = true;
  if (options.outline ?? true) {
    const outline = new THREE.Mesh(outlineShape(geometry), outlineMaterial);
    outline.raycast = () => {};
    mesh.add(outline);
  }
  if (options.creases ?? true) {
    const creases = new LineSegments2(creaseShape(geometry), creaseMaterial);
    creases.raycast = () => {};
    mesh.add(creases);
  }
  options.children?.forEach((child) => mesh.add(child));
  place(mesh, options);
  return mesh;
}

/** Several pieces that move together. */
export function group(children: THREE.Object3D[] = [], options: Placement = {}): THREE.Group {
  const node = new THREE.Group();
  children.forEach((child) => node.add(child));
  place(node, options);
  return node;
}

// ---------------------------------------------------------------- shapes (shared, so equal pieces reuse one geometry)

const shapes = new Map<string, THREE.BufferGeometry>();

function shared(key: string, create: () => THREE.BufferGeometry): THREE.BufferGeometry {
  let geometry = shapes.get(key);
  if (!geometry) {
    geometry = create();
    shapes.set(key, geometry);
  }
  return geometry;
}

/** A flat rectangle with round corners, centred on zero. */
export function roundedRect(width: number, height: number, radius: number): THREE.Shape {
  const shape = new THREE.Shape();
  const x = -width / 2;
  const y = -height / 2;
  const r = Math.min(radius, width / 2, height / 2);
  shape.moveTo(x + r, y);
  shape.lineTo(x + width - r, y);
  shape.absarc(x + width - r, y + r, r, -Math.PI / 2, 0);
  shape.lineTo(x + width, y + height - r);
  shape.absarc(x + width - r, y + height - r, r, 0, Math.PI / 2);
  shape.lineTo(x + r, y + height);
  shape.absarc(x + r, y + height - r, r, Math.PI / 2, Math.PI);
  shape.lineTo(x, y + r);
  shape.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5);
  return shape;
}

/** Gives a flat outline some depth. The key must be unique per shape. */
export function extrude(key: string, shape: THREE.Shape, depth: number, curveSegments = 14): THREE.BufferGeometry {
  return shared(`extrude ${key} ${depth}`, () => {
    const geometry = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments });
    geometry.translate(0, 0, -depth / 2);
    return geometry;
  });
}

/** x, y, width, height and corner radius of an opening in a panel. */
export type Hole = readonly [number, number, number, number, number];

/** A rounded panel with rounded openings cut through it. */
export function panel(key: string, width: number, height: number, depth: number, radius: number, holes: readonly Hole[]): THREE.BufferGeometry {
  const shape = roundedRect(width, height, radius);
  holes.forEach(([x, y, w, h, r]) => {
    const points = roundedRect(w, h, r).getPoints(6);
    shape.holes.push(new THREE.Path(points.map((point) => new THREE.Vector2(point.x + x, point.y + y))));
  });
  return extrude(key, shape, depth);
}

/** A plate with round corners. */
export const slab = (width: number, height: number, depth: number, radius = 0.1): THREE.BufferGeometry =>
  extrude(`slab ${width} ${height} ${radius}`, roundedRect(width, height, radius), depth, 7);

export const box = (width: number, height: number, depth: number): THREE.BufferGeometry =>
  shared(`box ${width} ${height} ${depth}`, () => new THREE.BoxGeometry(width, height, depth));

export const cylinder = (top: number, bottom: number, height: number, segments = 28): THREE.BufferGeometry =>
  shared(`cylinder ${top} ${bottom} ${height} ${segments}`, () => new THREE.CylinderGeometry(top, bottom, height, segments));

export const ball = (radius: number, segments = 22, rows = 16): THREE.BufferGeometry =>
  shared(`ball ${radius} ${segments} ${rows}`, () => new THREE.SphereGeometry(radius, segments, rows));

/** A round stick with round ends. `length` is the distance between the centres of its ends. */
export const capsule = (radius: number, length: number): THREE.BufferGeometry =>
  shared(`capsule ${radius} ${length}`, () => new THREE.CapsuleGeometry(radius, length, 5, 16));

export const ring = (radius: number, tube: number, arc = Math.PI * 2): THREE.BufferGeometry =>
  shared(`ring ${radius} ${tube} ${arc}`, () => new THREE.TorusGeometry(radius, tube, 10, 36, arc));

/** A bendy wire through the given points. */
export function wire(points: readonly Vec3[], segments: number, radius: number, sides: number): THREE.BufferGeometry {
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((point) => new THREE.Vector3(...point))), segments, radius, sides);
}

// ---------------------------------------------------------------- painted pictures

export type Painter = (context: CanvasRenderingContext2D, width: number, height: number) => void;

/** A canvas that can be repainted, and the texture that shows it. */
export interface Canvas {
  context: CanvasRenderingContext2D;
  texture: THREE.CanvasTexture;
}

export function createCanvas(width: number, height: number): Canvas {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser cannot draw on a canvas");
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return { context, texture };
}

/** Paints once and returns the picture as a texture. */
export function paint(width: number, height: number, painter: Painter): THREE.CanvasTexture {
  const { context, texture } = createCanvas(width, height);
  painter(context, width, height);
  return texture;
}

interface PictureOptions extends Placement {
  transparent?: boolean;
  doubleSided?: boolean;
}

/** Shows a painted texture on a flat rectangle, without shading. */
export function picture(width: number, height: number, texture: THREE.Texture, options: PictureOptions = {}): THREE.Mesh {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshBasicMaterial({ map: texture, transparent: options.transparent ?? false, side: options.doubleSided ? THREE.DoubleSide : THREE.FrontSide }),
  );
  place(mesh, options);
  return mesh;
}
