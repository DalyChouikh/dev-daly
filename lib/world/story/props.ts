/** Choreography of the remote, the phone and the desktop as you scroll. */
import * as THREE from "three";
import type { View } from "../labels";
import { between, clamp, easeInOut, easeOutBack, mix } from "../timeline";
import { createOldPhone, createRemote, createTower, type Gadget } from "./gadgets";

const CAMERA_TO_PROP = 9.6;
/** Where the desktop lands on the desk. */
const TOWER_HOME = new THREE.Vector3(-2.68, 1.6, -0.35);

/** On portrait screens the remote has to fit between the big word and the text under it. */
export interface HeroFit {
  height: number;
  scale: number;
}

export function fitHero({ width, height }: View, textTop: number): HeroFit {
  const top = 0.12 * height + 0.27 * width;
  const bottom = textTop - 14;
  return { height: 0.75 + (0.592 - (top + bottom) / 2 / height) * 5.144, scale: clamp((bottom - top) / (0.53 * height), 0.5, 1) };
}

export interface PropsFrame {
  now: number;
  time: number;
  view: View;
  camera: THREE.PerspectiveCamera;
  tilt: { x: number; y: number };
  hero: HeroFit;
}

export interface StoryProps {
  roots: THREE.Group[];
  update: (frame: PropsFrame) => void;
  /** Whether a point, given in device coordinates (-1 to 1), is on the remote's red button. */
  isOnPower: (pointer: THREE.Vector2, camera: THREE.Camera) => boolean;
  /** Pushes the red button down once. */
  pressPower: () => void;
}

/** How deep the red button goes, and how many seconds it takes to come back. */
const PRESS = { depth: 0.09, seconds: 0.32 };

export function createStoryProps(): StoryProps {
  const remote = createRemote();
  const phone = createOldPhone();
  const tower = createTower();
  const start = new THREE.Vector3();
  const raycaster = new THREE.Raycaster();
  /** Milliseconds, by the clock of performance.now(). */
  let pressedAt = Number.NEGATIVE_INFINITY;

  /** Drops in from above, floats, then leaves to the left. */
  const float = ({ root }: Gadget, { time, tilt }: PropsFrame, x: number, height: number, turn: number, arriving: number, leaving: number) => {
    const landed = easeOutBack(clamp(arriving));
    const gone = easeInOut(clamp(leaving));
    root.visible = arriving > 0 && leaving < 1;
    root.position.set(x - gone * 9, height - (1 - landed) * 7 + Math.sin(time * 1.1) * 0.05, 5 + gone * 2);
    root.rotation.set(0.12 + tilt.y * 0.08, turn + tilt.x * 0.14, (1 - landed) * 0.8 + gone * 0.9);
  };

  const updateRemote = (frame: PropsFrame) => {
    const { now, view, camera, hero } = frame;
    const { portrait } = view;
    const aside = easeInOut(between(now, 0.55, 1.55));
    const halfWidth = CAMERA_TO_PROP * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect;
    const besideTheWord = portrait ? 0.35 : Math.min(2.95, halfWidth * 0.63);
    float(remote, frame, mix(besideTheWord, portrait ? 0 : 1.15, aside), mix(portrait ? hero.height : 1.5, portrait ? 2.4 : 1.55, aside), mix(-0.5, -0.95, aside), 1, between(now, 2.15, 2.6));
    remote.root.rotation.z += mix(-0.2, 0.1, aside);
    remote.root.scale.setScalar(mix(portrait ? hero.scale : 1, portrait ? 0.6 : 0.94, aside) * (portrait ? 0.72 : 1));
    remote.open(between(now, 0.75, 1.95));
    remote.power.position.z = -PRESS.depth * Math.sin(clamp((performance.now() - pressedAt) / 1000 / PRESS.seconds) * Math.PI);
  };

  const updatePhone = (frame: PropsFrame) => {
    const { now, view } = frame;
    const aside = easeInOut(between(now, 2.7, 3.5));
    float(phone, frame, view.portrait ? 0 : -1.15, view.portrait ? 2.4 : 1.55, mix(0.3, 0.98, aside), between(now, 2.25, 2.75), between(now, 3.75, 4.2));
    phone.root.scale.setScalar(view.portrait ? mix(0.72, 0.46, aside) : 1);
    phone.open(between(now, 2.75, 3.55));
  };

  /** Drops in, opens, closes again and flies to its place on the desk. */
  const updateTower = ({ now, time, view, tilt }: PropsFrame) => {
    const { root } = tower;
    root.visible = now > 3.85;
    if (!root.visible) return;
    const landed = easeOutBack(between(now, 3.85, 4.35));
    const flight = easeInOut(between(now, 5.45, 6.05));
    start.set(view.portrait ? -0.1 : 1.5, (view.portrait ? 2.2 : 1.35) - (1 - landed) * 8, 4.2);
    root.position.lerpVectors(start, TOWER_HOME, flight);
    root.position.y += Math.sin(flight * Math.PI) * 1.2;
    root.rotation.set(0.1 * (1 - flight), mix(-0.78 + tilt.x * 0.12, 0.06, flight) + (1 - landed), 0);
    root.scale.setScalar(mix(view.portrait ? 0.4 : 0.72, 1, flight));
    tower.open(between(now, 4.35, 5) * (1 - between(now, 5.1, 5.5)));
    tower.animate?.(time);
  };

  return {
    roots: [remote.root, phone.root, tower.root],
    update(frame) {
      updateRemote(frame);
      updatePhone(frame);
      updateTower(frame);
    },
    isOnPower(pointer, camera) {
      if (!remote.root.visible) return false;
      raycaster.setFromCamera(pointer, camera);
      return raycaster.intersectObject(remote.powerArea, false).length > 0;
    },
    pressPower() {
      pressedAt = performance.now();
    },
  };
}
