import * as THREE from "three";
import { box, extrude, group, INK, paint, type Painter, part, picture, slab } from "../kit";
import { defineObject } from "./define";

const ANSWERS = [
  ["#8fe3b0", "I'm going"],
  ["#ffd76b", "I'll be late"],
  ["#ff9aa8", "I can't"],
];

const paintInvite: Painter = (g, width, height) => {
  g.fillStyle = "#f4f0ff";
  g.fillRect(0, 0, width, height);
  g.fillStyle = INK;
  g.font = "700 42px sans-serif";
  g.fillText("Weekly", 40, 130);
  g.fillText("meeting", 40, 180);
  g.fillStyle = "#8c7bd8";
  g.fillRect(40, 210, 190, 12);
  g.fillRect(40, 236, 130, 12);
  ANSWERS.forEach(([colour, text], i) => {
    g.fillStyle = colour;
    g.strokeStyle = INK;
    g.lineWidth = 7;
    g.beginPath();
    g.roundRect(34, 330 + i * 124, width - 68, 100, 26);
    g.fill();
    g.stroke();
    g.fillStyle = INK;
    g.font = "700 38px sans-serif";
    g.fillText(text, 66, 394 + i * 124);
  });
};

function flapShape(): THREE.Shape {
  const shape = new THREE.Shape();
  shape.moveTo(-0.58, 0.38);
  shape.lineTo(0.58, 0.38);
  shape.lineTo(0, -0.08);
  shape.closePath();
  return shape;
}

/** A phone with an invitation on it, hiding an envelope, a calendar and a database. */
export function createPhone() {
  const envelope = part(slab(1.2, 0.8, 0.07, 0.04), "#ffffff", {
    position: [0, 1, -0.02],
    travel: [-0.95, 0.25, 0.25],
    turn: [0, 0.2, 0.18],
    children: [part(extrude("envelope flap", flapShape(), 0.03), "#ff7b7b", { position: [0, 0, 0.05] })],
  });
  const storage = part(slab(0.86, 0.6, 0.3, 0.05), "#3ecf8e", { position: [0, 0.75, -0.05], travel: [0.95, -0.35, -0.05], scale: 0.8 });
  const calendar = group(
    [
      part(slab(0.8, 0.8, 0.07, 0.07), "#ffffff"),
      part(slab(0.8, 0.22, 0.08, 0.05), "#ff5a45", { position: [0, 0.29, 0.01] }),
      ...Array.from({ length: 6 }, (_, i) =>
        part(box(0.12, 0.12, 0.09), i === 4 ? "#6a4df5" : "#d9d6ea", {
          position: [-0.22 + (i % 3) * 0.22, i > 2 ? -0.18 : 0.04, 0.01],
          outline: false,
        }),
      ),
    ],
    { position: [0, 1.2, -0.03], travel: [0.95, 0.75, 0.4], turn: [0, -0.2, -0.12] },
  );
  const screen = group(
    [part(slab(1.04, 2.05, 0.08, 0.16), "#c5b3ff"), picture(0.88, 1.78, paint(380, 760, paintInvite), { position: [0, 0, 0.045] })],
    { position: [0, 1.03, 0.06], travel: [0, 0, 1] },
  );
  const root = group([
    part(slab(1.04, 2.05, 0.12, 0.16), INK, { position: [0, 1.03, -0.04], travel: [0, 0, -0.75] }),
    storage,
    envelope,
    calendar,
    screen,
  ]);
  return defineObject("phone", root, {
    screen: { node: screen, side: -1, height: -0.5 },
    envelope: { node: envelope, side: -1, height: 0.6 },
    storage: { node: storage, side: 1, height: -0.6 },
    calendar: { node: calendar, side: 1, height: 0.6 },
  });
}
