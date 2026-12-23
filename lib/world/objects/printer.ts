import type * as THREE from "three";
import { ball, box, cylinder, FACING, group, INK, paint, type Painter, part, picture, slab } from "../kit";
import { drawQrCode, QR_LABEL } from "../qr";
import { defineObject } from "./define";

const WINDOW_BUTTONS = ["#ff5a45", "#ffc83d", "#36c275"];

const paintWebsite: Painter = (g, width, height) => {
  g.fillStyle = "#000000";
  g.fillRect(0, 0, width, height);
  g.fillStyle = "#ffffff";
  g.font = "700 34px sans-serif";
  g.fillText("Make a QR code", 26, 70);
  g.fillText("for a link", 26, 112);
  g.strokeStyle = "#ffd21a";
  g.lineWidth = 6;
  g.strokeRect(26, 160, 220, 44);
  g.fillRect(306, 60, 180, 180);
  drawQrCode(g, 318, 72, 156, "#000000");
};

const paintTerminal: Painter = (g, width, height) => {
  g.fillStyle = INK;
  g.fillRect(0, 0, width, height);
  g.fillStyle = "#5bd68a";
  g.font = "700 30px monospace";
  g.fillText("$ qrgen", 26, 60);
  g.fillStyle = "#ffffff";
  g.fillRect(180, 96, 190, 190);
  drawQrCode(g, 192, 108, 166, INK);
};

const paintReceipt: Painter = (g, width, height) => {
  g.fillStyle = "#ffffff";
  g.fillRect(0, 0, width, height);
  drawQrCode(g, 40, 60, 240, INK);
  g.fillStyle = INK;
  g.font = "700 34px sans-serif";
  g.textAlign = "center";
  g.fillText(QR_LABEL, width / 2, 360);
};

function appWindow(colour: string, content: THREE.Texture): THREE.Object3D[] {
  return [
    part(slab(1.5, 1.06, 0.08, 0.07), colour),
    picture(1.4, 0.89, content, { position: [0, -0.04, 0.045] }),
    ...WINDOW_BUTTONS.map((button, i) =>
      part(ball(0.035, 10, 8), button, { position: [-0.62 + i * 0.12, 0.465, 0.05], creases: false, outline: false }),
    ),
  ];
}

/** A receipt printer that works with a website and a terminal. The code on its paper is real. */
export function createPrinter() {
  const website = group(appWindow("#ffffff", paint(520, 330, paintWebsite)), {
    position: [0, 0.4, 0],
    scale: 0.5,
    grow: 2.5,
    travel: [-0.55, 1.25, 0.7],
    turn: [0, 0.16, 0.04],
  });
  const terminal = group(appWindow("#4a4474", paint(520, 330, paintTerminal)), {
    position: [0, 0.4, 0],
    scale: 0.5,
    grow: 1.5,
    travel: [1.15, 0.4, 0.75],
    turn: [0, -0.25, -0.06],
  });
  const gear = group(
    [
      part(cylinder(0.3, 0.3, 0.16, 12), "#29c7ac", { rotation: FACING }),
      ...Array.from({ length: 8 }, (_, i) => {
        const angle = (i * Math.PI) / 4;
        return part(box(0.13, 0.13, 0.15), "#29c7ac", { position: [Math.cos(angle) * 0.33, Math.sin(angle) * 0.33, 0], rotation: [0, 0, angle] });
      }),
      part(cylinder(0.1, 0.1, 0.2, 14), INK, { rotation: FACING, creases: false }),
    ],
    { position: [0, 0.35, 0.1], travel: [0, -0.35, 1.25] },
  );
  const root = group([
    picture(0.8, 1.5, paint(320, 600, paintReceipt), {
      position: [0, 1.35, 0.1],
      rotation: [-0.16, 0, 0],
      doubleSided: true,
      travel: [0.95, 0.55, -0.5],
      turn: [0, -0.1, -0.12],
    }),
    part(cylinder(0.3, 0.3, 0.85, 30), "#ffffff", { position: [0, 0.45, -0.1], rotation: [0, 0, Math.PI / 2], travel: [0, 0.1, -0.75] }),
    gear,
    website,
    terminal,
    part(slab(1.5, 0.75, 1, 0.16), "#ff7b3d", { position: [0, 0.38, 0], travel: [0, -0.55, -0.35] }),
    part(slab(1.1, 0.12, 0.1, 0.04), INK, { position: [0, 0.76, 0.1], creases: false, rotation: FACING, travel: [0, -0.55, -0.35] }),
    part(cylinder(0.08, 0.08, 0.06, 16), "#ffc83d", { position: [0.55, 0.3, 0.52], rotation: FACING, travel: [0, -0.55, -0.35] }),
  ]);
  return defineObject("printer", root, {
    website: { node: website, side: -1, height: 0.95 },
    terminal: { node: terminal, side: 1, height: -0.15 },
    gear: { node: gear, side: -1, height: -0.8 },
  });
}
