/** The game world inside the old monitor: a small coastal town, two players and one big screen. */
import * as THREE from "three";
import { ball, box, cylinder, extrude, group, INK, inkFont, createCanvas, paint, part, picture, roundedRect, slab } from "../kit";
import { clamp, easeInOut, mix } from "../timeline";
import { createActor } from "./people/animation";
import { createDaly, createFriend } from "./people/characters";

const CODE = ["public class Hello {", "  public static void main(String[] args) {", '    System.out.println("hello");', "  }", "}"];
const CODE_LENGTH = CODE.join("\n").length;
const TYPING_ENDS = 0.72;
const PROGRAM_RUNS = 0.84;
const EDITOR = { width: 1280, height: 800, console: 560 };
const SYNTAX = [
  { matches: /^(public|class|static|void)$/, colour: "#ff8fb8" },
  { matches: /^"/, colour: "#ffe08a" },
  { matches: /^(System|out|println|String|Hello|main)$/, colour: "#7fd6ff" },
];

/** The editor on the big screen. `amount` types the program, then runs it. */
function createEditor() {
  const { context: g, texture } = createCanvas(EDITOR.width, EDITOR.height);
  let shown = "";
  const type = (amount: number) => {
    const visible = Math.round(Math.min(1, amount / TYPING_ENDS) * CODE_LENGTH);
    const running = amount > PROGRAM_RUNS;
    const state = `${visible} ${running}`;
    if (state === shown) return;
    shown = state;
    g.fillStyle = "#1b2147";
    g.fillRect(0, 0, EDITOR.width, EDITOR.height);
    g.fillStyle = "#e9e6f5";
    g.fillRect(0, 0, EDITOR.width, 62);
    g.fillStyle = INK;
    g.font = inkFont(34);
    g.fillText("Hello.java", 40, 43);
    g.fillStyle = running ? "#36c275" : "#8f8ba8";
    g.beginPath();
    g.moveTo(1196, 14);
    g.lineTo(1228, 31);
    g.lineTo(1196, 48);
    g.fill();
    g.font = "700 42px monospace";
    let typed = 0;
    CODE.forEach((line, row) => {
      let x = 44;
      line.split(/(\s+|"[^"]*"|[(){};.[\]])/).forEach((word) => {
        const left = visible - typed;
        if (left > 0 && word) {
          g.fillStyle = SYNTAX.find(({ matches }) => matches.test(word))?.colour ?? "#ffffff";
          const letters = word.slice(0, left);
          g.fillText(letters, x, 142 + row * 72);
          x += g.measureText(letters).width;
        }
        typed += word.length;
      });
      typed += 1;
    });
    g.fillStyle = "#0f1330";
    g.fillRect(0, EDITOR.console, EDITOR.width, EDITOR.height - EDITOR.console);
    g.fillStyle = "#8f8ba8";
    g.font = inkFont(30);
    g.fillText("Console", 40, 610);
    if (running) {
      g.fillStyle = "#5bf09a";
      g.font = "700 76px monospace";
      g.fillText("hello", 44, 712);
    }
    texture.needsUpdate = true;
  };
  type(0);
  return { texture, type };
}

function createNameTag(text: string, colour: string): THREE.Mesh {
  const texture = paint(680, 168, (g, width, height) => {
    g.font = inkFont(84);
    const length = g.measureText(text).width + 70;
    g.fillStyle = INK;
    g.beginPath();
    g.roundRect((width - length) / 2, 10, length, height - 20, 40);
    g.fill();
    g.fillStyle = colour;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(text, width / 2, height / 2 + 6);
  });
  return picture(1.7, 0.42, texture, { transparent: true });
}

function createHouse(x: number, z: number, width: number, height: number, door: number): THREE.Group {
  const depth = 2.2;
  return group(
    [
      part(box(width, height, depth), "#fff6ea", { position: [0, height / 2, 0] }),
      part(slab(0.6, 1.15, 0.1, 0.28), "#2f6fe0", { position: [door, 0.57, depth / 2 + 0.03] }),
      part(slab(0.5, 0.55, 0.1, 0.2), "#2f6fe0", { position: [-door, height * 0.66, depth / 2 + 0.03] }),
      part(box(width + 0.12, 0.14, depth + 0.12), "#ffe3c0", { position: [0, height, 0] }),
    ],
    { position: [x, 0, z] },
  );
}

function createPalm(x: number, z: number, height: number): THREE.Group {
  const leaves = Array.from({ length: 7 }, (_, i) =>
    group(
      [part(extrude("palm leaf", roundedRect(1.5, 0.34, 0.16), 0.06, 7), i % 2 ? "#1f9d6b" : "#2fb87c", { position: [0.72, 0.02, 0], rotation: [Math.PI / 2, 0, 0] })],
      { position: [0, height, 0], rotation: [0, i * 0.9, -0.42] },
    ),
  );
  return group([part(cylinder(0.12, 0.2, height, 9), "#a86a3c", { position: [0, height / 2, 0] }), ...leaves], { position: [x, 0, z] });
}

function createLights(): THREE.Object3D[] {
  const sky = new THREE.HemisphereLight("#ffe3d0", "#7a4aa8", 1.7);
  const sun = new THREE.DirectionalLight("#fff0d0", 2.1);
  sun.position.set(-6, 9, 7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 10, bottom: -6 });
  sun.shadow.bias = -0.002;
  sun.shadow.normalBias = 0.03;
  return [sky, sun];
}

function paintSunset(g: CanvasRenderingContext2D, width: number, height: number): void {
  const sky = g.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, "#3c2a86");
  sky.addColorStop(0.42, "#e0508f");
  sky.addColorStop(0.62, "#ff9a5a");
  sky.addColorStop(0.75, "#ffd98a");
  g.fillStyle = sky;
  g.fillRect(0, 0, width, height);
}

export interface TownFrame {
  time: number;
  /** 0 to 1: they walk towards each other, stop, wave and talk. */
  meeting: number;
  /** 0 to 1: they turn to the big screen and write their first program. */
  lesson: number;
  portrait: boolean;
  aspect: number;
}

export interface Town {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  update: (frame: TownFrame) => void;
}

const during = (value: number, from: number, to: number) => (value >= from && value < to ? 1 : 0);

export function createTown(): Town {
  const scene = new THREE.Scene();
  scene.background = paint(8, 512, paintSunset);
  const plain = { outline: false, creases: false } as const;
  const sparkles = Array.from({ length: 9 }, (_, i) =>
    part(box(3.6 - i * 0.3, 0.02, 0.12), new THREE.MeshBasicMaterial({ color: "#ffd98a" }), { ...plain, castShadow: false, position: [3, -0.28, -24 + i * 1.7] }),
  );
  const palms = [createPalm(-3.9, -2.4, 3.3), createPalm(4.4, -2.5, 3), createPalm(12, -2, 3.4), createPalm(-11.5, -2, 3.1)];
  scene.add(
    ...createLights(),
    part(cylinder(3.4, 3.4, 0.1, 48), new THREE.MeshBasicMaterial({ color: "#fff0c2" }), { ...plain, castShadow: false, position: [3, 3.4, -30], rotation: [Math.PI / 2, 0, 0] }),
    part(box(90, 0.1, 40), "#2f86b8", { ...plain, position: [0, -0.35, -26] }),
    ...sparkles,
    part(box(60, 0.3, 11), "#ead2a4", { position: [0, -0.16, -0.6], outline: false }),
    part(box(60, 0.05, 4.2), "#6d6a92", { position: [0, 0.02, 0.9], outline: false }),
    ...Array.from({ length: 12 }, (_, i) => part(box(1.3, 0.02, 0.14), "#fff6da", { ...plain, position: [-15 + i * 2.7, 0.06, 0.9] })),
    createHouse(-6.4, -3.6, 2.6, 2.5, 0.6),
    createHouse(-8.9, -3.2, 2.2, 1.9, -0.5),
    createHouse(6.9, -3.5, 2.7, 2.2, -0.6),
    createHouse(9.6, -3.2, 2.4, 3, 0.5),
    part(ball(0.95, 26, 14), "#fff6ea", { position: [-6.4, 2.5, -3.6], creases: false }),
    ...palms,
  );

  const editor = createEditor();
  const billboard = group(
    [
      ...[-2.1, 2.1].map((x) => part(box(0.22, 3, 0.22), "#7a4a86", { position: [x, 1.3, -0.1] })),
      part(slab(6, 3.8, 0.24, 0.14), "#5a3a8f", { position: [0, 3.9, 0] }),
      picture(5.68, 3.55, editor.texture, { position: [0, 3.9, 0.13] }),
    ],
    { position: [0, 0, -3.4], scale: 0.9 },
  );
  const daly = createDaly();
  const friend = createFriend();
  const dalyTag = createNameTag("16, Tunisia", "#ffb56b");
  const friendTag = createNameTag("14, Greece", "#8fc6ff");
  scene.add(billboard, daly.root, friend.root, dalyTag, friendTag);

  const playDaly = createActor(daly.rig);
  const playFriend = createActor(friend.rig, 1.3);
  const camera = new THREE.PerspectiveCamera(34, 4 / 3, 0.1, 90);
  const lookAt = new THREE.Vector3();
  const lessonSeat = new THREE.Vector3();
  const lessonView = new THREE.Vector3();

  const act = (time: number, meeting: number, lesson: number) => {
    const walking = during(meeting, 0.01, 0.55);
    const met = meeting > 0.56;
    const learning = lesson > 0.12;
    const typing = during(lesson, 0.26, PROGRAM_RUNS);
    const glance = Math.sin(time * 0.8) > 0.2;
    const cheer = during(lesson, PROGRAM_RUNS + 0.02, 0.985);
    playDaly(time, {
      walk: walking,
      wave: during(meeting, 0.55, 0.76),
      talk: learning ? 0 : during(meeting, 0.8, 2),
      look: learning ? (glance ? -0.55 * typing : 0) : met ? 0.55 : 0,
      think: typing,
      nod: typing,
      cheer,
    });
    const reading = meeting < 0.57;
    const pose = playFriend(time + 0.4, {
      walk: walking,
      read: reading ? 1 : 0,
      carry: reading ? 0 : 1,
      talk: learning ? during(lesson, 0.12, PROGRAM_RUNS) : during(meeting, 0.64, 0.8),
      look: learning ? (cheer || lesson >= 0.985 || !glance ? 0.6 : 0) : met ? -0.55 : 0,
      point: Math.sin(time * 0.8) > -0.75 ? during(lesson, 0.2, PROGRAM_RUNS) : 0,
    });
    friend.openBook.visible = pose.read > 0.5;
    friend.closedBook.visible = !friend.openBook.visible;
  };

  return {
    scene,
    camera,
    update({ time, meeting, lesson, portrait, aspect }) {
      const arrival = 1 - (1 - clamp(meeting / 0.55)) ** 1.7;
      const turned = easeInOut(clamp(lesson / 0.22));
      const gap = portrait ? 0.7 : 0.8;
      const facing = mix(1.3, 0.72, easeInOut(clamp((meeting - 0.45) / 0.15)));
      daly.root.position.set(-4.2 + arrival * (4.2 - gap), 0, 1.3 - turned * 2.2);
      friend.root.position.set(4.4 - arrival * (4.4 - gap), 0, 1.3 - turned * 2.2);
      daly.root.rotation.y = facing * (1 - turned) + turned * Math.PI;
      friend.root.rotation.y = -facing * (1 - turned) - turned * Math.PI;
      act(time, meeting, lesson);

      dalyTag.position.set(daly.root.position.x - (portrait ? 0.2 : 0.12), 2.46, 1.3);
      friendTag.position.set(friend.root.position.x + (portrait ? 0.24 : 0.14), 2.22, 1.34);
      dalyTag.visible = friendTag.visible = turned < 0.4;
      palms.forEach((palm, i) => {
        palm.rotation.z = Math.sin(time * 0.9 + i) * 0.025;
      });
      sparkles.forEach((sparkle, i) => {
        sparkle.position.x = 3 + Math.sin(time * 1.2 + i) * 0.3;
      });
      editor.type(clamp((lesson - 0.16) / 0.8));
      billboard.position.y = (1 - easeInOut(clamp(lesson / 0.16))) * 9;

      const distance = (9.6 - arrival * 1.2) * (portrait ? 1.7 : 1 + clamp(aspect - 1.65) * 0.42);
      camera.position.set(-0.6 + arrival * 0.6 + Math.sin(time * 0.3) * 0.12, 2.1 - turned * 0.3, distance);
      camera.position.lerp(lessonSeat.set(Math.sin(time * 0.3) * 0.15, 2.7, portrait ? 17 : 12.4), turned);
      lookAt.set(0, portrait ? 0.9 : 1.08, 0).lerp(lessonView.set(0, portrait ? 2.2 : 2.55, -2), turned);
      camera.lookAt(lookAt);
    },
  };
}
