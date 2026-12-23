/** The jointed body both characters share. Clothes are passed in, so each one stays easy to restyle. */
import * as THREE from "three";
import type { Vec3 } from "../../catalogue";
import { INK } from "../../kit";
import { createHead, type Head, type HeadLook } from "./head";
import { egg, joint, limb, loft, merged, moved, type Piece, roundTip, type Slice, stroke } from "./shapes";

const HIP_HEIGHT = 0.84;
const THIGH = 0.36;
const SHIN = 0.36;
const UPPER_ARM = 0.25;
const WRIST: Vec3 = [0, -0.248, 0];

export interface BodyLook extends HeadLook {
  scale: number;
  top: string;
  /** Long sleeves with a cuff in this colour, or bare arms. */
  sleeveCuff?: string;
  /** Long trousers with a cuff, or shorts with socks. */
  legs: { style: "trousers"; colour: string; cuff: string } | { style: "shorts"; colour: string };
  shoes: string;
  laces: string;
  watch?: string;
  /** Extra pieces of clothing on the chest and hips. */
  torso: Piece[];
  hips?: Piece[];
}

interface Leg {
  thigh: THREE.Group;
  shin: THREE.Group;
  foot: THREE.Group;
}

export const HANDS = ["relaxed", "open", "pointing"] as const;
export type Hand = (typeof HANDS)[number];

interface Arm {
  upper: THREE.Group;
  fore: THREE.Group;
  hands: Record<Hand, THREE.Object3D>;
}

/** Every joint an animation can move. Index 0 is the character's right side. */
export interface Rig {
  body: THREE.Group;
  torso: THREE.Group;
  hips: THREE.Group;
  legs: [Leg, Leg];
  arms: [Arm, Arm];
  head: Head;
}

export interface Person {
  root: THREE.Group;
  rig: Rig;
}

/** Slices that run from heel to toe instead of bottom to top: length, half width, half height, 0, height, squareness. */
const alongFoot = (slices: readonly Slice[]) =>
  moved(loft(slices.map(([z, width, height, x, lift = 0, squareness]): Slice => [z, width, height, x, -lift, squareness]), 16), [0, 0, 0], [Math.PI / 2, 0, 0]);

const shoe = (colour: string, laces: string): Piece[] => [
  [alongFoot([[-0.095, 0.03, 0.018, 0, 0.028], [-0.085, 0.066, 0.026, 0, 0.028, 2.6], [0.02, 0.078, 0.027, 0, 0.028, 2.8], [0.15, 0.084, 0.026, 0, 0.028, 2.6], [0.2, 0.06, 0.024, 0, 0.03, 2.4], [0.215, 0.02, 0.012, 0, 0.032]]), "#ffffff"],
  [alongFoot([[-0.084, 0.025, 0.026, 0, 0.08], [-0.072, 0.058, 0.046, 0, 0.084, 2.4], [0, 0.064, 0.05, 0, 0.084, 2.4], [0.08, 0.07, 0.04, 0, 0.074, 2.3], [0.15, 0.07, 0.032, 0, 0.062, 2.3], [0.188, 0.045, 0.02, 0, 0.055], [0.2, 0.012, 0.008, 0, 0.052]]), colour],
  [stroke([[-0.038, 0.122, 0.05], [0, 0.13, 0.054], [0.038, 0.122, 0.05]], 0.0085), laces, false],
  [stroke([[-0.042, 0.107, 0.088], [0, 0.114, 0.092], [0.042, 0.107, 0.088]], 0.0085), laces, false],
];

function trouserLeg(side: number, colour: string, cuff: string): { thigh: Piece[]; shin: Piece[]; foot: Piece[] } {
  return {
    foot: [],
    shin: [
      [loft([[-0.225, 0.045, 0.048], [-0.21, 0.068, 0.072, 0, -0.004], [-0.15, 0.07, 0.077, 0, -0.008], [-0.05, 0.077, 0.084], [0.03, 0.075, 0.08], [0.06, 0.03, 0.03]], 16), colour],
      [loft([[-0.262, 0.045, 0.048], [-0.256, 0.054, 0.058], [-0.215, 0.054, 0.058], [-0.205, 0.045, 0.048]], 14), cuff],
      [stroke([[-0.05, -0.185, 0.06], [0, -0.17, 0.077], [0.045, -0.182, 0.062]], 0.006), INK, false],
      [stroke([[side * 0.02, -0.02, 0.083], [side * 0.05, -0.035, 0.068], [side * 0.07, -0.03, 0.04]], 0.006), INK, false],
    ],
    thigh: [[loft([[-0.4, 0.04, 0.04], [-0.37, 0.078, 0.084], [-0.25, 0.088, 0.095], [-0.1, 0.1, 0.11], [0, 0.094, 0.1], [0.06, 0.05, 0.05]], 16), colour]],
  };
}

function shortsLeg(skin: string, colour: string, top: string): { thigh: Piece[]; shin: Piece[]; foot: Piece[] } {
  return {
    foot: [
      [loft([[0.1, 0.05, 0.05], [0.135, 0.053, 0.055], [0.175, 0.05, 0.053], [0.19, 0.045, 0.048]], 14), "#ffffff"],
      [stroke([[-0.045, 0.165, 0.033], [0, 0.167, 0.056], [0.045, 0.165, 0.033]], 0.007), top, false],
    ],
    shin: [
      [loft([[-0.27, 0.04, 0.042], [-0.2, 0.044, 0.05, 0, -0.006], [-0.1, 0.054, 0.062, 0, -0.012], [0, 0.052, 0.056], [0.05, 0.03, 0.03]], 14), skin],
      [stroke([[-0.02, -0.004, 0.053], [0.004, -0.014, 0.056], [0.024, -0.004, 0.052]], 0.0055), INK, false],
    ],
    thigh: [
      [loft([[-0.365, 0.045, 0.05], [-0.28, 0.056, 0.062], [-0.2, 0.06, 0.066]], 14), skin],
      [loft([[-0.29, 0.088, 0.096], [-0.282, 0.106, 0.114], [-0.25, 0.108, 0.116], [-0.1, 0.106, 0.114], [0, 0.096, 0.102], [0.06, 0.05, 0.05]], 18), colour],
      [stroke([[-0.095, -0.255, 0.045], [-0.03, -0.258, 0.112], [0.04, -0.258, 0.11], [0.098, -0.255, 0.04]], 0.006), INK, false],
    ],
  };
}

function createLeg(side: -1 | 1, look: BodyLook): Leg {
  const { legs } = look;
  const pieces = legs.style === "trousers" ? trouserLeg(side, legs.colour, legs.cuff) : shortsLeg(look.skin, legs.colour, look.top);
  const foot = joint([...shoe(look.shoes, look.laces), ...pieces.foot], [0, -SHIN, 0]);
  const shin = joint(pieces.shin, [0, -THIGH, 0], [foot]);
  return { thigh: joint(pieces.thigh, [side * 0.098, HIP_HEIGHT, 0], [shin]), shin, foot };
}

const HAND_SHAPES: Record<Hand, (side: -1 | 1, skin: string) => Piece[]> = {
  relaxed: (side, skin) => [
    [loft([[-0.118, 0.018, 0.02, 0, 0.012], [-0.098, 0.034, 0.045, 0, 0.012, 2.4], [-0.055, 0.04, 0.056, 0, 0.006, 2.4], [-0.015, 0.034, 0.042, 0, 0, 2.2], [0.012, 0.03, 0.034]], 12), skin],
    [limb([[0, -0.03, 0.03], [-side * 0.006, -0.055, 0.066], [-side * 0.004, -0.09, 0.076]], roundTip(0.0185, 0.25, 6), 8, 7), skin],
    [stroke([[side * 0.036, -0.112, 0.008], [side * 0.043, -0.085, 0.012], [side * 0.044, -0.066, 0.012]], 0.0045), INK, false],
    [stroke([[side * 0.036, -0.104, 0.03], [side * 0.042, -0.08, 0.034], [side * 0.042, -0.066, 0.034]], 0.0045), INK, false],
  ],
  open: (side, skin) => {
    const fingers = [[-0.032, 0.052], [-0.011, 0.066], [0.011, 0.068], [0.031, 0.058]].map(([z, length]): Piece => [
      limb([[0, -0.07, z], [0, -0.07 - length * 0.55, z * 1.35], [0.002, -0.07 - length, z * 1.75]], roundTip(0.0135, 0.15), 8, 8), skin,
    ]);
    const thumb: Piece = [limb([[0, -0.02, side * 0.03], [0, -0.045, side * 0.066], [0, -0.075, side * 0.085]], roundTip(0.0155, 0), 8, 8), skin];
    const palm: Piece = [loft([[-0.085, 0.024, 0.03, 0, 0.002, 2.4], [-0.07, 0.029, 0.046, 0, 0.002, 2.6], [-0.03, 0.028, 0.043, 0, 0, 2.4], [0.01, 0.026, 0.031]], 12), skin];
    return [palm, ...fingers, thumb].map(([shape, colour]): Piece => [moved(shape, [0, 0, 0], [0, Math.PI / 2, 0]), colour]);
  },
  pointing: (side, skin) => [
    [loft([[-0.09, 0.02, 0.03, 0, 0.004], [-0.075, 0.034, 0.044, 0, 0.002, 2.5], [-0.03, 0.034, 0.043, 0, 0, 2.4], [0.01, 0.028, 0.032]], 12), skin],
    [limb([[0, -0.07, 0.03], [0, -0.118, 0.032], [0, -0.158, 0.038]], roundTip(0.0145, 0.18), 8, 8), skin],
    [limb([[0, -0.03, 0.03], [-side * 0.01, -0.05, 0.058], [-side * 0.012, -0.078, 0.06]], roundTip(0.0155, 0), 8, 8), skin],
    [stroke([[side * 0.035, -0.09, -0.02], [side * 0.04, -0.066, -0.018]], 0.0045), INK, false],
    [stroke([[side * 0.036, -0.09, 0], [side * 0.041, -0.066, 0.002]], 0.0045), INK, false],
  ],
};

function createArm(side: -1 | 1, look: BodyLook): Arm {
  const { skin, top, sleeveCuff, watch } = look;
  const shoulder: Slice[] = [[0.025, 0.048, 0.06, -side * 0.014], [0.045, 0.015, 0.02, -side * 0.024]];
  const forearm: Piece[] = sleeveCuff
    ? [
        [loft([[-0.215, 0.04, 0.042], [-0.2, 0.062, 0.064], [-0.12, 0.064, 0.068], [-0.02, 0.063, 0.066], [0.03, 0.058, 0.062], [0.055, 0.025, 0.025]], 14), top],
        [loft([[-0.25, 0.04, 0.042], [-0.244, 0.046, 0.049], [-0.205, 0.047, 0.05], [-0.198, 0.04, 0.042]], 14), sleeveCuff],
        [stroke([[side * 0.02, 0.006, 0.062], [side * 0.05, -0.008, 0.045], [side * 0.066, 0, 0.012]], 0.0055), INK, false],
      ]
    : [[loft([[-0.25, 0.03, 0.033], [-0.2, 0.034, 0.037], [-0.1, 0.042, 0.046], [0, 0.041, 0.045], [0.045, 0.02, 0.02]], 14), skin]];
  if (watch && side > 0) forearm.push([loft([[-0.222, 0.036, 0.039], [-0.218, 0.041, 0.044], [-0.196, 0.041, 0.044], [-0.192, 0.036, 0.039]], 14), watch]);
  const upperArm: Piece[] = sleeveCuff
    ? [[loft([[-0.285, 0.03, 0.03], [-0.25, 0.057, 0.061], [-0.12, 0.064, 0.071], [-0.03, 0.068, 0.078], ...shoulder], 14), top]]
    : [
        [loft([[-0.27, 0.03, 0.033], [-0.2, 0.042, 0.046], [-0.1, 0.045, 0.05]], 12), skin],
        [loft([[-0.17, 0.05, 0.054], [-0.165, 0.072, 0.078], [-0.14, 0.074, 0.08], [-0.04, 0.07, 0.08], ...shoulder], 14), top],
        [stroke([[-0.055, -0.143, 0.054], [0, -0.145, 0.082], [0.055, -0.143, 0.054]], 0.0055), INK, false],
      ];
  const hand = (name: Hand) => {
    const node = merged(HAND_SHAPES[name](side, skin));
    node.position.set(...WRIST);
    return node;
  };
  const hands = { relaxed: hand("relaxed"), open: hand("open"), pointing: hand("pointing") };
  const fore = joint(forearm, [0, -UPPER_ARM, 0], Object.values(hands));
  return { upper: joint(upperArm, [side * 0.218, 0.44, 0], [fore]), fore, hands };
}

/** Builds a character from a look. The root stands on the ground and faces the viewer. */
export function createPerson(look: BodyLook): Person {
  const legs: [Leg, Leg] = [createLeg(-1, look), createLeg(1, look)];
  const arms: [Arm, Arm] = [createArm(-1, look), createArm(1, look)];
  const head = createHead(look, [0, 0.6, 0]);
  const chest: Piece = [
    loft([[0, 0.12, 0.1], [0.02, 0.19, 0.145, 0, 0, 2.3], [0.1, 0.2, 0.155, 0, 0.004, 2.4], [0.24, 0.21, 0.16, 0, 0.006, 2.5], [0.36, 0.216, 0.15, 0, 0, 2.5], [0.445, 0.19, 0.126, 0, -0.006, 2.3], [0.505, 0.115, 0.092, 0, -0.006, 2.1], [0.535, 0.06, 0.055]], 26, 4),
    look.top,
  ];
  const neck: Piece = [loft([[0.5, 0.072, 0.072, 0, -0.006], [0.56, 0.064, 0.066], [0.64, 0.064, 0.066, 0, 0.004]], 14), look.skin];
  const torso = joint([chest, neck, ...look.torso], [0, HIP_HEIGHT, 0], [arms[0].upper, arms[1].upper, head.node]);
  const seat: Piece = [loft([[-0.13, 0.05, 0.06], [-0.1, 0.13, 0.115], [-0.03, 0.182, 0.136, 0, 0, 2.3], [0.05, 0.18, 0.135, 0, 0, 2.3], [0.07, 0.12, 0.09]], 20), look.legs.colour];
  const hips = joint([seat, ...(look.hips ?? [])], [0, HIP_HEIGHT, 0]);
  const body = new THREE.Group().add(torso, hips, legs[0].thigh, legs[1].thigh);
  const root = new THREE.Group().add(body);
  root.scale.setScalar(look.scale);
  return { root, rig: { body, torso, hips, legs, arms, head } };
}

/** Small round tip, used on strings. */
export const bead = (position: Vec3): Piece => [moved(egg(0.012, [1, 1.5, 1], 8), position), INK, false];
