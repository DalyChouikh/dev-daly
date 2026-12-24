/** The room around the desk: tiled wall, window with a view of Monastir, desk, shelves and floor. */
import * as THREE from "three";
import { ball, box, createCanvas, extrude, group, INK, paint, part, slab } from "./kit";
import { between, drawerAt, easeInOut, easeOutBack, mix } from "./timeline";

const WOOD = "#e79a50";
const DARK_WOOD = "#c97b3c";
const INSIDE = "#8f5226";
const BLUE = "#1f5fe0";
const WALL = { night: "#2b3780", day: "#f2f5ff" };
const TILES = { night: "#6472b8", day: "#ffffff" };
const FULL_CIRCLE = Math.PI * 2;

function paintTile(g: CanvasRenderingContext2D, size: number): void {
  g.fillStyle = "#f7f9ff";
  g.fillRect(0, 0, size, size);
  g.strokeStyle = INK;
  g.lineWidth = 5;
  const fill = (colour: string, trace: () => void) => {
    g.fillStyle = colour;
    g.beginPath();
    trace();
    g.fill();
    g.stroke();
  };
  const corners = [[0, 0], [size, 0], [0, size], [size, size]];
  corners.forEach(([x, y]) => fill(BLUE, () => g.arc(x, y, 72, 0, FULL_CIRCLE)));
  corners.forEach(([x, y]) => fill("#ffc83d", () => g.arc(x, y, 34, 0, FULL_CIRCLE)));
  fill(BLUE, () => {
    for (let i = 0; i < 16; i++) {
      const radius = i % 2 ? 40 : 88;
      const angle = (i * Math.PI) / 8;
      g.lineTo(size / 2 + Math.cos(angle) * radius, size / 2 + Math.sin(angle) * radius);
    }
    g.closePath();
  });
  fill("#ff7b3d", () => g.arc(size / 2, size / 2, 26, 0, FULL_CIRCLE));
  g.strokeRect(0, 0, size, size);
}

/** The sea and the old fortress, blended from night (0) to day (1). */
function createWindowView() {
  const { context: g, texture } = createCanvas(700, 620);
  const blend = (night: string, day: string, amount: number) => `#${new THREE.Color(night).lerp(new THREE.Color(day), amount).getHexString()}`;
  const draw = (day: number) => {
    g.fillStyle = blend("#141c4a", "#8ed4f5", day);
    g.fillRect(0, 0, 700, 620);
    g.fillStyle = blend("#fff3cf", "#fff6cf", day);
    g.beginPath();
    g.arc(520, mix(150, 130, day), 52, 0, FULL_CIRCLE);
    g.fill();
    if (day < 0.5) {
      g.fillStyle = "#ffffff";
      for (let star = 0; star < 40; star++) g.fillRect((star * 97) % 700, (star * 53) % 330, 4, 4);
    }
    g.fillStyle = blend("#1d4a80", "#2a9bc9", day);
    g.fillRect(0, 400, 700, 220);
    g.fillStyle = blend("#0c1233", "#e2b878", day);
    g.strokeStyle = INK;
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(-10, 460);
    g.lineTo(-10, 300);
    for (let tooth = 0; tooth < 8; tooth++) {
      const x = tooth * 38;
      g.lineTo(x, 300);
      g.lineTo(x, 278);
      g.lineTo(x + 20, 278);
      g.lineTo(x + 20, 300);
    }
    g.lineTo(300, 460);
    g.closePath();
    g.fill();
    g.stroke();
    const block = (x: number, y: number, width: number, height: number) => {
      g.beginPath();
      g.rect(x, y, width, height);
      g.fill();
      g.stroke();
    };
    block(176, 130, 78, 200);
    [176, 206, 236].forEach((x) => block(x, 110, 18, 22));
    g.fillStyle = day < 0.5 ? "#ffd76b" : INK;
    g.fillRect(206, 186, 18, 34);
    g.fillRect(70, 350, 20, 40);
    texture.needsUpdate = true;
  };
  draw(0);
  return { texture, draw };
}

function archShape(width: number, height: number): THREE.Shape {
  const shape = new THREE.Shape();
  shape.moveTo(-width / 2, -height / 2);
  shape.lineTo(width / 2, -height / 2);
  shape.lineTo(width / 2, height / 2 - width / 2);
  shape.absarc(0, height / 2 - width / 2, width / 2, 0, Math.PI);
  shape.closePath();
  return shape;
}

function createWindow(view: THREE.Texture): THREE.Group {
  const frame = archShape(3.1, 3.5);
  frame.holes.push(new THREE.Path(archShape(2.6, 3).getPoints(20)));
  const glass = { width: 2.8, height: 3.2 };
  const geometry = new THREE.ShapeGeometry(archShape(glass.width, glass.height), 20);
  const position = geometry.getAttribute("position");
  const uv = geometry.getAttribute("uv");
  for (let i = 0; i < position.count; i++) uv.setXY(i, position.getX(i) / glass.width + 0.5, position.getY(i) / glass.height + 0.5);
  const pane = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ map: view }));
  pane.position.z = -0.06;
  return group(
    [
      pane,
      part(extrude("window frame", frame, 0.22), BLUE),
      part(box(0.1, 3, 0.1), BLUE, { position: [0, 0, 0.02] }),
      part(box(2.6, 0.1, 0.1), BLUE, { position: [0, -0.05, 0.02] }),
      part(box(3.4, 0.16, 0.5), BLUE, { position: [0, -1.75, 0.12] }),
    ],
    { position: [0, 3.62, -1.6] },
  );
}

/** Where the front of a closed drawer is, and how far the middle one comes out. */
const DRAWER = { front: 1.34, reach: 1.16 };

/** The front of a drawer. Only the one that opens needs a box behind it. */
function createDrawer(x: number, opens: boolean): THREE.Group {
  const side = (at: number) => part(box(0.08, 0.6, 1.2), INSIDE, { position: [at, 0.02, -0.64] });
  const inside = opens
    ? [side(-1.64), side(1.64), part(box(3.3, 0.06, 1.2), INSIDE, { position: [0, -0.27, -0.64] }), part(box(3.3, 0.6, 0.08), INSIDE, { position: [0, 0.02, -1.24] })]
    : [];
  return group([part(slab(3.6, 0.7, 0.08, 0.05), WOOD), part(ball(0.1), "#ffc83d", { position: [0, 0, 0.1], creases: false }), ...inside], {
    position: [x, -0.72, DRAWER.front],
  });
}

function createDesk(drawers: THREE.Object3D[]): THREE.Group {
  return group([
    part(box(14.4, 0.22, 3.1), WOOD, { position: [0, -0.11, 0] }),
    part(box(13.8, 1, 0.12), DARK_WOOD, { position: [0, -0.72, 1.25] }),
    ...[-6.7, 6.7].map((x) => part(box(0.34, 5, 0.34), DARK_WOOD, { position: [x, -2.6, 1.2] })),
    ...drawers,
  ]);
}

function createShelf(x: number, width: number): THREE.Group {
  const bracket = (at: number) => part(box(0.12, 0.5, 0.7), DARK_WOOD, { position: [at, -0.36, -0.2] });
  return group([part(box(width, 0.14, 1.15), WOOD, { position: [0, -0.07, 0] }), bracket(-width / 2 + 0.4), bracket(width / 2 - 0.4)], { position: [x, 2.42, -1.05] });
}

export interface Room {
  root: THREE.Group;
  /** Builds the room as the story reaches it, and turns night into day. */
  update: (now: number) => void;
}

/** How far the night has turned into day, from 0 to 1. */
export const daylight = (now: number): number => easeInOut(between(now, 10.2, 11));

/** `opensDrawer` says whether a project lies in the middle drawer. */
export function createRoom(opensDrawer: boolean): Room {
  const wallMaterial = new THREE.MeshToonMaterial({ color: WALL.day });
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(70, 26), wallMaterial);
  wall.position.set(0, 6, -1.7);
  const pattern = paint(256, 256, paintTile);
  pattern.wrapS = pattern.wrapT = THREE.RepeatWrapping;
  pattern.repeat.set(54, 1.55);
  const tileMaterial = new THREE.MeshToonMaterial({ map: pattern });
  const tiles = new THREE.Mesh(new THREE.PlaneGeometry(70, 2), tileMaterial);
  tiles.position.set(0, 0.6, -1.66);
  wall.receiveShadow = tiles.receiveShadow = true;
  const backWall = group([wall, tiles, part(box(70, 0.12, 0.14), BLUE, { position: [0, 1.66, -1.62], outline: false })]);

  const view = createWindowView();
  const window = createWindow(view.texture);
  const drawer = createDrawer(0, opensDrawer);
  const desk = createDesk([createDrawer(-4.6, false), drawer, createDrawer(4.6, false)]);
  const shelves = [createShelf(-4.7, 3), createShelf(4.4, 4.5)];
  // It reaches far under the camera, which steps back a long way in narrow windows.
  const floor = part(box(70, 0.2, 34), "#b9452f", { position: [0, -4.6, 13], outline: false });
  const root = group([backWall, window, desk, ...shelves, floor]);

  const dayColour = new THREE.Color();
  let paintedDay = -1;
  const paintDaylight = (day: number) => {
    const settled = day === 1 && paintedDay !== 1;
    if (Math.abs(day - paintedDay) <= 0.02 && !settled) return;
    paintedDay = day;
    view.draw(day);
    wallMaterial.color.set(WALL.night).lerp(dayColour.set(WALL.day), day);
    tileMaterial.color.set(TILES.night).lerp(dayColour.set(TILES.day), day);
  };

  return {
    root,
    update(now) {
      root.visible = now > 5.3;
      if (!root.visible) return;
      backWall.position.y = (1 - easeInOut(between(now, 5.35, 6))) * -16;
      desk.position.y = (1 - easeInOut(between(now, 5.4, 6.05))) * -9;
      if (opensDrawer) drawer.position.z = DRAWER.front + drawerAt(now).pulled * DRAWER.reach;
      floor.visible = now > 5.6;
      window.scale.setScalar(Math.max(0.001, easeOutBack(between(now, 5.75, 6.15))));
      shelves.forEach((shelf, i) => {
        const arrival = between(now, 10.55 + i * 0.08, 10.9 + i * 0.08);
        shelf.visible = arrival > 0;
        shelf.scale.setScalar(Math.max(0.001, easeOutBack(arrival)));
      });
      paintDaylight(daylight(now));
    },
  };
}
