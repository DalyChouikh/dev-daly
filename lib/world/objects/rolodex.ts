import * as THREE from "three";
import { box, cylinder, extrude, group, INK, inkFont, paint, type Painter, part, picture, slab } from "../kit";
import { defineObject } from "./define";

const TABS = ["#ff5a45", "#ffc83d", "#29c7ac", "#6a4df5", "#ff86bd"];
const CARD_COUNT = 13;
const AXLE_HEIGHT = 0.5;
const SIDEWAYS = [0, 0, Math.PI / 2] as const;

/** An invented job, scored the way the tool scores real ones. */
const paintJobCard: Painter = (g, width, height) => {
  g.fillStyle = "#fffdf4";
  g.fillRect(0, 0, width, height);
  g.fillStyle = INK;
  g.font = inkFont(46);
  g.fillText("Backend intern", 28, 66);
  g.font = inkFont(30);
  g.fillText("Northwind Labs", 28, 108);
  g.fillStyle = "#e0402b";
  g.font = inkFont(84);
  g.fillText("92", 28, 214);
  [0.92, 0.7, 0.82].forEach((amount, i) => {
    g.fillStyle = "#d9d6ea";
    g.fillRect(160, 146 + i * 28, 210, 16);
    g.fillStyle = "#1f5fe0";
    g.fillRect(160, 146 + i * 28, 210 * amount, 16);
  });
};

const paintMorningCard: Painter = (g, width, height) => {
  g.fillStyle = "#ffc83d";
  g.fillRect(0, 0, width, height);
  g.fillStyle = "#ff7b3d";
  g.strokeStyle = INK;
  g.lineWidth = 8;
  g.beginPath();
  g.arc(width / 2, height * 0.66, 62, Math.PI, Math.PI * 2);
  g.fill();
  g.stroke();
  for (let ray = 0; ray < 7; ray++) {
    const angle = Math.PI + (ray * Math.PI) / 6;
    g.beginPath();
    g.moveTo(width / 2 + Math.cos(angle) * 82, height * 0.66 + Math.sin(angle) * 82);
    g.lineTo(width / 2 + Math.cos(angle) * 108, height * 0.66 + Math.sin(angle) * 108);
    g.stroke();
  }
  g.beginPath();
  g.moveTo(40, height * 0.66);
  g.lineTo(width - 40, height * 0.66);
  g.stroke();
};

function flapShape(): THREE.Shape {
  const shape = new THREE.Shape();
  shape.moveTo(-0.27, 0.17);
  shape.lineTo(0.27, 0.17);
  shape.lineTo(0, -0.04);
  shape.closePath();
  return shape;
}

/** A wheel of index cards, one per job. It keeps turning on its own. */
export function createRolodex() {
  const wheel = group(
    Array.from({ length: CARD_COUNT }, (_, i) => {
      const angle = -1.9 + (i / (CARD_COUNT - 1)) * 3.1;
      const tab = part(slab(0.14, 0.07, 0.022, 0.02), TABS[i % TABS.length], { position: [-0.2 + (i % 5) * 0.1, 0.2, 0], creases: false });
      return part(slab(0.6, 0.36, 0.018, 0.03), i % 2 ? "#fff6dc" : "#ffffff", {
        position: [0, Math.cos(angle) * 0.27, Math.sin(angle) * 0.27],
        rotation: [angle, 0, 0],
        children: [tab],
      });
    }),
    { position: [0, AXLE_HEIGHT, 0] },
  );
  const card = group(
    [part(slab(0.62, 0.38, 0.03, 0.03), "#ffffff"), picture(0.58, 0.34, paint(410, 240, paintJobCard), { position: [0, 0, 0.017] })],
    { position: [0, 0.62, 0.3], rotation: [-0.5, 0, 0], scale: 0.95, grow: 2.1, travel: [-0.72, 0.78, 0.7], turn: [0.42, 0.14, 0.06] },
  );
  const morning = group(
    [part(slab(0.5, 0.5, 0.03, 0.04), "#ffc83d"), picture(0.46, 0.46, paint(300, 300, paintMorningCard), { position: [0, 0, 0.017] })],
    { position: [0, 0.5, -0.1], scale: 0.55, grow: 2.2, travel: [0.62, 1.12, 0.3], turn: [0, -0.18, -0.1] },
  );
  const envelope = group(
    [
      part(slab(0.56, 0.36, 0.05, 0.03), "#ffffff"),
      part(extrude("rolodex flap", flapShape(), 0.02), "#ff7b7b", { position: [0, 0, 0.036] }),
    ],
    { position: [0, 0.45, 0], scale: 0.6, grow: 2.3, travel: [0.98, 0.3, 0.6], turn: [0, -0.25, 0.1] },
  );
  const knob = (side: -1 | 1) =>
    group(
      [
        part(cylinder(0.17, 0.17, 0.1, 18), "#ff5a45", { rotation: SIDEWAYS }),
        part(cylinder(0.06, 0.06, 0.13, 12), "#ffc83d", { rotation: SIDEWAYS, creases: false }),
      ],
      { position: [side * 0.44, AXLE_HEIGHT, 0], travel: [side * 0.34, -0.4, 0.5] },
    );
  const right = knob(1);
  const root = group([
    part(slab(0.86, 0.6, 0.12, 0.08), INK, { position: [0, 0.06, 0], rotation: [-Math.PI / 2, 0, 0], travel: [0, -0.3, 0] }),
    ...[-0.36, 0.36].map((x) => part(box(0.05, 0.5, 0.2), "#4a4474", { position: [x, 0.32, 0], travel: [0, -0.3, 0] })),
    wheel,
    morning,
    envelope,
    card,
    knob(-1),
    right,
  ]);
  return defineObject(
    "rolodex",
    root,
    {
      card: { node: card, side: -1, height: 0.95 },
      tab: { node: morning, side: 1, height: 0.95 },
      envelope: { node: envelope, side: 1, height: 0.02 },
      knob: { node: right, side: 1, height: -0.8 },
    },
    (time) => {
      wheel.rotation.x = Math.sin(time * 0.6) * 0.14;
    },
  );
}
