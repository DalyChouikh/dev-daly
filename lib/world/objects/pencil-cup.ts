import type { Vec3 } from "../catalogue";
import { cylinder, group, INK, paint, type Painter, part, picture, slab } from "../kit";
import { defineObject } from "./define";

const SWATCHES = [INK, "#ff5a45", "#ffc83d", "#29c7ac", "#3a5cff"];

function paintPaper(g: CanvasRenderingContext2D, width: number, height: number, title: string): void {
  g.fillStyle = "#fffaf0";
  g.fillRect(0, 0, width, height);
  g.lineCap = g.lineJoin = "round";
  g.lineWidth = 13;
  g.strokeStyle = "#ff5a45";
  g.beginPath();
  g.moveTo(104, 330);
  g.lineTo(120, 170);
  g.lineTo(150, 170);
  g.lineTo(164, 330);
  g.closePath();
  g.stroke();
  g.strokeStyle = "#ffc83d";
  g.beginPath();
  g.moveTo(170, 160);
  g.lineTo(230, 130);
  g.moveTo(170, 178);
  g.lineTo(234, 196);
  g.moveTo(98, 160);
  g.lineTo(36, 130);
  g.stroke();
  g.fillStyle = INK;
  g.font = "700 34px sans-serif";
  g.textAlign = "center";
  g.fillText(title, width / 2, 70);
}

const paintDrawer: Painter = (g, width, height) => {
  paintPaper(g, width, height, "lighthouse");
  SWATCHES.forEach((colour, i) => {
    g.fillStyle = colour;
    g.beginPath();
    g.arc(40 + i * 45, 430, 17, 0, Math.PI * 2);
    g.fill();
  });
};

const paintGuesser: Painter = (g, width, height) => {
  paintPaper(g, width, height, "_ _ _ _ _");
  g.fillStyle = "#ffe08a";
  g.beginPath();
  g.roundRect(20, 400, width - 40, 60, 16);
  g.fill();
  g.fillStyle = INK;
  g.font = "700 26px sans-serif";
  g.fillText("so close!", width / 2, 440);
};

/** A cup of pencils with two phones: one draws, one guesses. */
export function createPencilCup() {
  const pencil = (colour: string, x: number, lean: number, travel: Vec3) =>
    group(
      [
        part(cylinder(0.09, 0.09, 1.1, 6), colour),
        part(cylinder(0, 0.09, 0.2, 6), "#ffe0b8", { position: [0, 0.65, 0] }),
        part(cylinder(0, 0.035, 0.08, 6), INK, { position: [0, 0.72, 0], creases: false }),
      ],
      { position: [x, 0.95, 0], rotation: [0, 0, lean], travel },
    );
  const phone = (side: -1 | 1, colour: string, painter: Painter) =>
    group(
      [part(slab(0.62, 1.16, 0.1, 0.1), colour), picture(0.52, 0.98, paint(260, 490, painter), { position: [0, 0, 0.055] })],
      { position: [side * 0.36, 0.58, 0.32], rotation: [-0.14, 0, 0], travel: [side * 0.85, 0.35, 0.8], turn: [0, side * -0.35, side * -0.08] },
    );
  const left = phone(-1, "#ffc83d", paintDrawer);
  const right = phone(1, "#ff86bd", paintGuesser);
  const root = group([
    part(cylinder(0.42, 0.36, 0.8, 30), "#29c7ac", { position: [0, 0.4, -0.1], travel: [0, -0.35, -0.6] }),
    pencil("#ffc83d", -0.12, 0.16, [-0.5, 1, 0]),
    pencil("#ff5a45", 0.1, -0.14, [0.35, 1.15, -0.1]),
    pencil("#3a5cff", 0, 0.02, [-0.05, 1.45, -0.2]),
    left,
    right,
  ]);
  return defineObject("pencil-cup", root, {
    left: { node: left, side: -1, height: 0.7 },
    right: { node: right, side: 1, height: 0.7 },
  });
}
