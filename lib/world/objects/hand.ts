import * as THREE from "three";
import type { Vec3 } from "../catalogue";
import { ball, capsule, cylinder, FACING, group, INK, paint, type Painter, part, patterned, ring, slab, wire } from "../kit";
import { between, easeInOut, mix } from "../timeline";
import { defineObject } from "./define";

const SKIN = "#e9a77e";
const WOOL = "#2f6fc4";
const QUILT = "#ffb81f";
/** The colour Yeddin marks a hand with. */
const MINT = "#6fe3b0";

// ---------------------------------------------------------------- what the hand can do

/** How far each finger is bent, from 0 (straight) to 1 (in the fist): index, middle, ring and little finger. */
type Bends = readonly [number, number, number, number];

interface Pose {
  fingers: Bends;
  /** Turns of the thumb at its root, and how far its tip is bent. */
  thumb: { root: Vec3; tip: number };
  /** How far the fingers are apart. */
  spread: number;
  /** Turn of the whole hand, and the shift that keeps it on its sleeve. */
  wrist?: { turn: number; shift: Vec3 };
}

/** The thumb lies across the bent fingers. */
const THUMB_ACROSS: Pose["thumb"] = { root: [1.05, 0, 0.72], tip: 0.75 };
const UPRIGHT: NonNullable<Pose["wrist"]> = { turn: 0, shift: [0, 0, 0] };

/** The gestures of the app, seen from the front. */
const POSES = {
  open: { fingers: [0, 0, 0, 0], thumb: { root: [0.15, 0, -0.78], tip: 0 }, spread: 1 },
  point: { fingers: [0, 1, 1, 1], thumb: THUMB_ACROSS, spread: 0.2 },
  pinch: { fingers: [0.5, 0.2, 0.12, 0.05], thumb: { root: [0.85, 0, -0.12], tip: 0.3 }, spread: 0.7 },
  scroll: { fingers: [0, 0, 1, 1], thumb: THUMB_ACROSS, spread: 1.15 },
  louder: { fingers: [1, 1, 1, 1], thumb: { root: [0.05, 0, -1.5], tip: -0.1 }, spread: 0, wrist: { turn: Math.PI / 2, shift: [0.27, 0.3, 0] } },
} satisfies Record<string, Pose>;

type Gesture = keyof typeof POSES;

/** What the hand shows, one after the other. It starts with the pose for visitors who want less motion. */
const ROUTINE: readonly Gesture[] = ["point", "pinch", "point", "scroll", "louder", "open"];
/** Seconds each gesture is held, including the change to it. */
const HOLD = 2;
const CHANGE = 0.34;

// ---------------------------------------------------------------- the hand

interface FingerShape {
  at: Vec3;
  /** Lean to the side when the hand is spread. */
  lean: number;
  bones: readonly [number, number, number];
  radius: number;
}

const FINGERS: readonly FingerShape[] = [
  { at: [0.215, 0.56, 0], lean: -0.16, bones: [0.25, 0.17, 0.12], radius: 0.088 },
  { at: [0.045, 0.6, 0], lean: -0.02, bones: [0.28, 0.19, 0.13], radius: 0.091 },
  { at: [-0.125, 0.57, 0], lean: 0.12, bones: [0.26, 0.17, 0.12], radius: 0.087 },
  { at: [-0.275, 0.49, 0], lean: 0.29, bones: [0.2, 0.13, 0.1], radius: 0.076 },
];
/** Turns of the three joints of a finger that is fully bent. */
const FULL_BEND = [1.42, 1.72, 1.0];
const THUMB: FingerShape = { at: [0.2, 0.17, 0.07], lean: 0, bones: [0.2, 0.19, 0.13], radius: 0.098 };

const marker = new THREE.MeshBasicMaterial({ color: MINT, depthTest: false, transparent: true, toneMapped: false });
const markerInk = new THREE.MeshBasicMaterial({ color: INK, depthTest: false, transparent: true });
const markerLine = new THREE.MeshBasicMaterial({ color: "#ffffff", depthTest: false, transparent: true, toneMapped: false });

/** What Yeddin sees: it lies over the hand, so it is drawn last and never hidden. */
function overlay(geometry: THREE.BufferGeometry, material: THREE.Material, order: number): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.renderOrder = order;
  mesh.raycast = () => {};
  return mesh;
}

/** One of the 21 points. */
function createPoint(at: Vec3): THREE.Group {
  return group([overlay(ball(0.05, 12, 8), markerInk, 3), overlay(ball(0.034, 12, 8), marker, 4)], { position: at });
}

/** A line between two points. */
function createLink(from: Vec3, to: Vec3): THREE.Group {
  const start = new THREE.Vector3(...from);
  const along = new THREE.Vector3(...to).sub(start);
  const link = overlay(cylinder(0.011, 0.011, 1, 8), markerLine, 2);
  link.position.copy(start).addScaledVector(along, 0.5);
  link.scale.y = along.length();
  link.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), along.normalize());
  return group([link]);
}

interface Finger {
  root: THREE.Group;
  joints: THREE.Group[];
  marks: THREE.Group[];
}

/** Three bones, each one hanging on the last, with a point on every joint and on the tip. */
function createFinger({ at, bones, radius }: FingerShape): Finger {
  const joints: THREE.Group[] = [];
  const marks: THREE.Group[] = [];
  let next: THREE.Object3D[] = [];
  bones.toReversed().forEach((bone, index) => {
    const end: Vec3 = [0, bone, 0];
    const points = index === 0 ? [createPoint(end), createPoint([0, 0, 0])] : [createPoint([0, 0, 0])];
    const link = createLink([0, 0, 0], end);
    marks.unshift(...points, link);
    next.forEach((child) => child.position.set(...end));
    const joint = group([part(capsule(radius, bone), SKIN, { position: [0, bone / 2, 0], creases: false }), ...next, link, ...points]);
    joints.unshift(joint);
    next = [joint];
  });
  return { root: group([joints[0]], { position: at }), joints, marks };
}

function palmShape(): THREE.Shape {
  const shape = new THREE.Shape();
  shape.moveTo(-0.13, -0.06);
  shape.quadraticCurveTo(-0.29, 0.12, -0.29, 0.42);
  shape.quadraticCurveTo(-0.29, 0.52, -0.2, 0.55);
  shape.quadraticCurveTo(0.04, 0.62, 0.2, 0.56);
  shape.quadraticCurveTo(0.27, 0.53, 0.26, 0.42);
  shape.quadraticCurveTo(0.26, 0.12, 0.15, -0.06);
  shape.quadraticCurveTo(0.01, -0.13, -0.13, -0.06);
  return shape;
}

/** Lines everybody has in the palm of the hand. */
const PALM_LINES: readonly (readonly Vec3[])[] = [
  [[0.2, 0.42, 0.155], [0.07, 0.36, 0.155], [0.01, 0.22, 0.155], [0.03, 0.06, 0.155]],
  [[0.17, 0.46, 0.155], [0, 0.41, 0.155], [-0.18, 0.29, 0.155]],
];

interface Hand {
  root: THREE.Group;
  marks: THREE.Group[];
  /** Moves from one gesture to another. */
  show: (from: Pose, to: Pose, amount: number) => void;
}

/** Height of the hand's root above the middle of the sleeve. */
const WRIST = 0.66;

function createHand3d(): Hand {
  const fingers = FINGERS.map(createFinger);
  const thumb = createFinger(THUMB);
  const palm = new THREE.ExtrudeGeometry(palmShape(), { depth: 0.12, bevelThickness: 0.08, bevelSize: 0.07, bevelSegments: 4, curveSegments: 6 });
  palm.translate(0, 0, -0.06);
  const wrist: Vec3 = [0, -0.02, 0];
  const knuckles: Vec3[] = [THUMB.at, ...FINGERS.map(({ at }) => at)];
  const web = [
    createPoint(wrist),
    ...[knuckles[0], knuckles[1], knuckles[4]].map((knuckle) => createLink(wrist, knuckle)),
    ...[0, 1, 2, 3].map((index) => createLink(knuckles[index], knuckles[index + 1])),
  ];
  const root = group([
    part(palm, SKIN, { creases: false }),
    part(ball(0.15), SKIN, { position: [0.14, 0.14, 0.06], scale: [1, 1.35, 0.8], creases: false }),
    ...PALM_LINES.map((points) => part(wire(points, 14, 0.008, 5), INK, { outline: false, creases: false, castShadow: false })),
    ...fingers.map((finger) => finger.root),
    thumb.root,
    ...web,
  ]);
  return {
    root,
    marks: [...web, ...fingers.flatMap(({ marks }) => marks), ...thumb.marks],
    show(from, to, amount) {
      const spread = mix(from.spread, to.spread, amount);
      fingers.forEach(({ joints }, index) => {
        const bend = mix(from.fingers[index], to.fingers[index], amount);
        joints.forEach((joint, bone) => {
          joint.rotation.x = 0.06 + bend * FULL_BEND[bone];
        });
        joints[0].rotation.z = FINGERS[index].lean * spread;
      });
      const [first, second, tip] = thumb.joints;
      const turn = (axis: 0 | 1 | 2) => mix(from.thumb.root[axis], to.thumb.root[axis], amount);
      first.rotation.set(turn(0), turn(1), turn(2));
      second.rotation.z = mix(from.thumb.tip, to.thumb.tip, amount) * 0.7;
      tip.rotation.z = mix(from.thumb.tip, to.thumb.tip, amount) * 0.7;
      const [start, end] = [from.wrist ?? UPRIGHT, to.wrist ?? UPRIGHT];
      root.rotation.z = mix(start.turn, end.turn, amount);
      root.position.set(mix(start.shift[0], end.shift[0], amount), WRIST + mix(start.shift[1], end.shift[1], amount), 0);
    },
  };
}

// ---------------------------------------------------------------- the cold evening

const STITCHES = { along: 5.2, around: 3 };
const QUILT_SIZE = { length: 1.45, height: 0.42, depth: 0.5 };

const paintQuilt: Painter = (g, width, height) => {
  g.fillStyle = QUILT;
  g.fillRect(0, 0, width, height);
  g.strokeStyle = "#c2700c";
  g.lineWidth = 9;
  g.strokeRect(0, 0, width, height);
};

/** A heap of quilt, puffed up between its stitches. It is higher around the arm, and flat where it lies. */
function quiltShape(): THREE.BufferGeometry {
  const shape = new THREE.PlaneGeometry(1, 1, 62, 36);
  const position = shape.getAttribute("position");
  const uv = shape.getAttribute("uv");
  for (let i = 0; i < position.count; i++) {
    const along = uv.getX(i) * 2 - 1;
    const angle = uv.getY(i) * Math.PI * 2;
    const down = along * STITCHES.along + uv.getY(i) * STITCHES.around * 2;
    const up = along * STITCHES.along - uv.getY(i) * STITCHES.around * 2;
    const puff = Math.sqrt(Math.abs(Math.sin(down * Math.PI) * Math.sin(up * Math.PI)));
    const round = Math.sqrt(Math.max(0, 1 - Math.abs(along) ** 5));
    const radius = round * (0.88 + puff * 0.15);
    const height = -Math.sin(angle) * radius * QUILT_SIZE.height;
    const heap = 0.86 + 0.22 * Math.cos(along * Math.PI) + 0.1 * Math.sin(along * 9);
    position.setXYZ(i, along * QUILT_SIZE.length, height > 0 ? height * heap : height * 0.7, -Math.cos(angle) * radius * QUILT_SIZE.depth);
    uv.setXY(i, down, up);
  }
  shape.computeVertexNormals();
  return shape;
}

const paintKnit: Painter = (g, width, height) => {
  g.fillStyle = WOOL;
  g.fillRect(0, 0, width, height);
  g.strokeStyle = "#1d4c91";
  g.lineWidth = 7;
  g.lineCap = "round";
  g.beginPath();
  g.moveTo(8, 10);
  g.lineTo(width / 2, height - 14);
  g.lineTo(width - 8, 10);
  g.stroke();
};

function createCursor(): THREE.Group {
  const shape = new THREE.Shape();
  const corners = [[0, 0], [0, -0.56], [0.13, -0.44], [0.21, -0.63], [0.31, -0.59], [0.23, -0.4], [0.4, -0.4]] as const;
  corners.forEach(([x, y], index) => (index === 0 ? shape.moveTo(x, y) : shape.lineTo(x, y)));
  shape.closePath();
  return group([part(new THREE.ExtrudeGeometry(shape, { depth: 0.09, bevelEnabled: false }), "#ffffff")]);
}

/** A hand that comes out from under a quilt and works the computer: it points, pinches, scrolls and turns the sound up. */
export function createHand() {
  const hand = createHand3d();
  const knit = paint(64, 64, paintKnit);
  knit.wrapS = knit.wrapT = THREE.RepeatWrapping;
  knit.repeat.set(9, 7);
  const quilting = paint(128, 128, paintQuilt);
  quilting.wrapS = quilting.wrapT = THREE.RepeatWrapping;

  const arm = group(
    [
      part(new THREE.CylinderGeometry(0.215, 0.27, 0.78, 28, 1, true), patterned(knit), { position: [0, 0.2, 0], creases: false }),
      part(cylinder(0.25, 0.25, 0.14, 28), WOOL, { position: [0, 0.58, 0] }),
      hand.root,
    ],
    { position: [0, 0.44, 0.02], travel: [0, 0.44, 0] },
  );
  const quilt = group(
    [
      part(quiltShape(), patterned(quilting), { creases: false, castShadow: false }),
      part(ring(0.31, 0.09), "#fff6e2", { position: [0, 0.37, 0.02], rotation: [Math.PI / 2 + 0.12, 0, 0], creases: false }),
    ],
    { position: [0, 0.42, 0], grow: 0.8 },
  );
  const camera = group(
    [
      part(cylinder(0.05, 0.05, 0.2, 14), INK, { position: [0, -0.24, 0], creases: false }),
      part(ball(0.2), "#ffffff", { creases: false }),
      part(cylinder(0.12, 0.14, 0.1, 24), INK, { position: [0, 0, 0.17], rotation: FACING }),
      part(cylinder(0.06, 0.06, 0.03, 18), "#8ed4f5", { position: [0, 0, 0.23], rotation: FACING, creases: false }),
      part(ball(0.026, 10, 8), MINT, { position: [0.1, 0.14, 0.12], creases: false }),
    ],
    { position: [-0.92, 1.0, 0.05], rotation: [-0.12, 0.85, 0], travel: [-0.02, 0.5, 0.3], grow: 1.25 },
  );
  const cursor = createCursor();
  const spark = [-0.5, 0.25, 1].map((angle) =>
    part(slab(0.035, 0.13, 0.04, 0.01), INK, { position: [Math.sin(angle - 0.9) * 0.2, Math.cos(angle - 0.9) * 0.2, 0.04], rotation: [0, 0, -(angle - 0.9)], outline: false, creases: false }),
  );
  const pointer = group([cursor, ...spark], { position: [0.95, 1.85, 0], travel: [0.02, 0.6, 0.3], grow: 1.2 });

  hand.show(POSES.point, POSES.point, 1);
  [...hand.marks, ...spark].forEach((node) => {
    node.visible = false;
  });
  return defineObject(
    "hand",
    group([quilt, arm, camera, pointer]),
    {
      points: { node: hand.root, side: 1, height: -0.15 },
      camera: { node: camera, side: -1, height: 0.8 },
      cursor: { node: cursor, side: 1, height: 0.95 },
      quilt: { node: quilt, side: -1, height: -0.75 },
    },
    (time, open) => {
      const step = Math.floor(time / HOLD);
      const held = time - step * HOLD;
      const gesture = ROUTINE[step % ROUTINE.length];
      const last = step === 0 ? gesture : ROUTINE[(step - 1) % ROUTINE.length];
      const change = easeInOut(between(held, 0, CHANGE));
      hand.show(POSES[last], POSES[gesture], change);

      const waving = (name: Gesture) => (gesture === name ? change : last === name ? 1 - change : 0);
      const drift = { x: Math.sin(time * 1.7) * 0.5 + Math.sin(time * 0.9) * 0.5, y: Math.cos(time * 1.3) };
      arm.rotation.z = -drift.x * 0.09 + waving("open") * Math.sin(time * 9) * 0.12;
      hand.root.position.y += waving("scroll") * Math.sin(time * 6) * 0.07;
      cursor.position.set(drift.x * 0.16, drift.y * 0.09, 0);
      const click = gesture === "pinch" ? between(held, CHANGE * 0.8, CHANGE) - between(held, CHANGE + 0.5, CHANGE + 0.6) : 0;
      cursor.scale.setScalar(1 - click * 0.14);
      spark.forEach((line) => {
        line.visible = click > 0;
      });

      const seen = between(open, 0.55, 0.95);
      hand.marks.forEach((mark) => {
        mark.visible = seen > 0;
      });
      marker.opacity = markerInk.opacity = markerLine.opacity = seen;
    },
    (time) => time > 0 && time % HOLD < CHANGE,
  );
}
