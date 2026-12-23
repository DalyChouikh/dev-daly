import type { Vec3 } from "../catalogue";
import { cylinder, group, paint, part, picture, slab, wire } from "../kit";
import { defineObject } from "./define";

function paintSailingBoat(g: CanvasRenderingContext2D, width: number, height: number): void {
  g.fillStyle = "#ffffff";
  g.fillRect(0, 0, width, height);
  g.lineCap = g.lineJoin = "round";
  g.lineWidth = 12;
  g.strokeStyle = "#1c9c9c";
  for (const y of [330, 380]) {
    g.beginPath();
    for (let x = 40; x < 640; x += 6) g.lineTo(x, y + Math.sin(x / 34) * 12);
    g.stroke();
  }
  g.beginPath();
  g.moveTo(200, 262);
  g.lineTo(440, 262);
  g.lineTo(400, 312);
  g.lineTo(240, 312);
  g.closePath();
  g.stroke();
  g.strokeStyle = "#f0381e";
  g.beginPath();
  g.moveTo(310, 262);
  g.lineTo(310, 80);
  g.lineTo(424, 236);
  g.lineTo(310, 236);
  g.stroke();
  g.beginPath();
  g.arc(548, 112, 38, 0, Math.PI * 2);
  g.stroke();
  for (let ray = 0; ray < 9; ray++) {
    const angle = (ray * Math.PI * 2) / 9;
    g.beginPath();
    g.moveTo(548 + Math.cos(angle) * 56, 112 + Math.sin(angle) * 56);
    g.lineTo(548 + Math.cos(angle) * 76, 112 + Math.sin(angle) * 76);
    g.stroke();
  }
}

/** One drawing on an easel that turns out to be two boards, joined by a wire. */
export function createEasel() {
  const drawing = paint(680, 460, paintSailingBoat);
  const board = (colour: string, z: number, travel: Vec3, turn: Vec3) =>
    group([part(slab(1.56, 1.1, 0.07, 0.05), colour), picture(1.42, 0.96, drawing, { position: [0, 0, 0.04] })], {
      position: [0, 1.12, z],
      rotation: [-0.1, 0, 0],
      travel,
      turn,
    });
  const leg = (x: number, z: number, lean: number, tilt: number) =>
    part(cylinder(0.035, 0.035, 1.9, 8), "#c97b3c", { position: [x, 0.92, z], rotation: [tilt, 0, lean], travel: [0, -0.4, -0.7] });

  const left = board("#29c7ac", 0.02, [-0.95, 0.12, 0.45], [0.1, 0.3, 0]);
  const right = board("#ff5a45", 0.06, [0.95, 0.12, 0.45], [0.1, -0.3, 0]);
  const cable = part(
    wire([[-1.5, 1.2, 0.4], [-0.7, 0.55, 0.7], [0.5, 1, 0.7], [1.5, 1.2, 0.4]], 40, 0.035, 8),
    "#ffc83d",
    { creases: false, position: [0, -0.02, -0.55], scale: 0.55, travel: [0, 0.22, 0.85] },
  );
  const root = group([leg(-0.5, -0.02, -0.12, -0.08), leg(0.5, -0.02, 0.12, -0.08), leg(0, -0.4, 0, 0.3), cable, left, right]);
  return defineObject("easel", root, {
    left: { node: left, side: -1, height: 0.8 },
    right: { node: right, side: 1, height: 0.8 },
    wire: { node: cable, side: 1, height: -0.8 },
  });
}
