import * as THREE from "three";
import type { Vec3 } from "../catalogue";
import { box, cylinder, extrude, FACING, group, INK, inkFont, paint, part, picture, slab } from "../kit";
import { drawQrCode } from "../qr";
import { defineObject } from "./define";

const LONG_LINK = "https://docs.google.com/forms/d/e/1FAIpQLSc7wXk";
const SHORT_LINK = "/r/welcome";

function bladeShape(): THREE.Shape {
  const blade = new THREE.Shape();
  blade.moveTo(0.035, 1.3);
  blade.quadraticCurveTo(-0.15, 0.85, -0.17, 0.22);
  blade.quadraticCurveTo(-0.17, -0.02, -0.08, -0.14);
  blade.quadraticCurveTo(0.02, -0.28, 0.1, -0.42);
  blade.lineTo(0.25, -0.36);
  blade.quadraticCurveTo(0.2, -0.16, 0.12, -0.02);
  blade.lineTo(0.035, 1.3);
  return blade;
}

function handleShape(): THREE.Shape {
  const handle = new THREE.Shape();
  handle.absellipse(0, 0, 0.27, 0.35, 0, Math.PI * 2);
  const hole = new THREE.Path();
  hole.absellipse(0, 0.01, 0.15, 0.22, 0, Math.PI * 2, true);
  handle.holes.push(hole);
  return handle;
}

interface StripMotion {
  position: Vec3;
  rotation: Vec3;
  grow: number;
  travel: Vec3;
  turn: Vec3;
}

function paperStrip(width: number, text: string, colour: string, motion: StripMotion): THREE.Group {
  const label = paint(Math.round(width * 420), 92, (g, w, h) => {
    g.fillStyle = colour;
    g.fillRect(0, 0, w, h);
    g.fillStyle = INK;
    g.font = inkFont(50);
    g.textBaseline = "middle";
    g.fillText(text, 16, h / 2 + 4, w - 32);
  });
  return group([part(box(width, 0.27, 0.03), colour), picture(width - 0.05, 0.22, label, { position: [0, 0, 0.017] })], motion);
}

/** Scissors that cut a long link into a short one with its own QR code. */
export function createScissors() {
  const blade = bladeShape();
  const handle = handleShape();
  const half = (side: -1 | 1) => {
    const metal = group([
      part(extrude(`scissor blade ${side}`, blade, 0.07), "#e3e8f7"),
      part(extrude("scissor handle", handle, 0.17), "#ff5a45", { position: [0.3, -0.7, 0], rotation: [0, 0, 0.22] }),
      part(box(0.02, 0.8, 0.012), "#ffffff", { position: [-0.045, 0.52, 0.036], rotation: [0, 0, -0.075], outline: false, creases: false }),
    ]);
    metal.scale.x = side;
    return group([metal], {
      position: [0, 1.02, side * 0.045],
      rotation: [0, 0, side * 0.27],
      scale: 0.98,
      travel: [side * 0.4, -0.3, 0.1],
      turn: [0, 0, side * 0.14],
    });
  };
  const code = paint(200, 200, (g, size) => {
    g.fillStyle = "#ffffff";
    g.fillRect(0, 0, size, size);
    drawQrCode(g, 10, 10, size - 20, INK);
  });
  const long = paperStrip(1.12, LONG_LINK, "#fff3c4", {
    position: [-0.6, 1.72, 0],
    rotation: [0, 0, 0.05],
    grow: 1.55,
    travel: [-0.35, 0.62, 0.45],
    turn: [0, 0.12, -0.03],
  });
  const short = paperStrip(0.5, SHORT_LINK, "#8fe3b0", {
    position: [0.27, 1.75, 0],
    rotation: [0, 0, -0.03],
    grow: 1.6,
    travel: [0.72, -0.28, 0.75],
    turn: [0, -0.12, -0.05],
  });
  const card = group([part(slab(0.62, 0.62, 0.05, 0.05), "#ffffff"), picture(0.52, 0.52, code, { position: [0, 0, 0.028] })], {
    position: [0.32, 0.5, -0.1],
    scale: 0.55,
    grow: 1.75,
    travel: [1.02, -0.02, 0.6],
    turn: [0, -0.2, -0.12],
  });
  const screw = part(cylinder(0.075, 0.075, 0.24, 18), "#ffc83d", { position: [0, 1.02, 0], rotation: FACING, travel: [0, -0.32, 0.85] });
  const root = group([long, short, card, half(1), half(-1), screw]);
  return defineObject("scissors", root, {
    long: { node: long, side: -1, height: 0.95 },
    short: { node: short, side: 1, height: 0.42 },
    code: { node: card, side: 1, height: -0.75 },
  });
}
