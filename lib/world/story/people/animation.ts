/** Turns "what is he doing" into joint angles. Every action fades in and out, so poses melt into each other. */
import * as THREE from "three";
import { HANDS, type Hand, type Rig } from "./body";

const { clamp, lerp } = THREE.MathUtils;

/** How much of each action is happening, from 0 to 1. `look` runs from -1 (his right) to 1 (his left). */
export interface Actions {
  walk: number;
  wave: number;
  read: number;
  talk: number;
  point: number;
  cheer: number;
  think: number;
  nod: number;
  carry: number;
  look: number;
}

const RESTING: Actions = { walk: 0, wave: 0, read: 0, talk: 0, point: 0, cheer: 0, think: 0, nod: 0, carry: 0, look: 0 };
const FADE_SPEED = 9;
/** Longer pauses than this mean a jump in the story, so the pose jumps too. */
const JUMP = 0.4;

/** How far a pose moves towards its target. A stopped clock means reduced motion, where poses change at once. */
function fadeAmount(elapsed: number): number {
  return elapsed === 0 || elapsed > JUMP ? 1 : 1 - Math.exp(-elapsed * FADE_SPEED);
}

const STEP_SPEED = 7.2;
const BLINK_EVERY = 3.4;
const BLINK_HALF = 0.09;

function poseLegs(rig: Rig, { walk, cheer }: Actions, time: number): void {
  const swing = Math.sin(time * STEP_SPEED);
  const lift = Math.cos(time * STEP_SPEED);
  rig.legs.forEach(({ thigh, shin, foot }, index) => {
    const opposite = index ? -1 : 1;
    const outwards = index ? 1 : -1;
    const hip = -0.52 * swing * opposite * walk;
    const knee = (0.12 + 0.95 * Math.max(0, lift * opposite) ** 1.4) * walk;
    thigh.rotation.set(hip - 0.1 * walk - cheer * 0.35, outwards * 0.16 * (1 - walk), outwards * 0.035 * (1 - walk));
    shin.rotation.x = knee + cheer * 0.7;
    foot.rotation.x = clamp(-(hip + knee) * 0.75 + 0.1 * walk, -0.5, 0.5) - cheer * 0.1;
  });
  const hop = Math.abs(Math.sin(time * 6.5)) * 0.2 * cheer;
  rig.body.position.y = (Math.abs(lift) * 0.035 - 0.03) * walk + hop;
}

function poseTorso(rig: Rig, { walk }: Actions, time: number): void {
  const swing = Math.sin(time * STEP_SPEED) * walk;
  const breath = Math.sin(time * 2.1);
  rig.hips.rotation.y = swing * 0.12;
  rig.torso.rotation.set(0.05 * walk + breath * 0.008, -swing * 0.14, Math.sin(time * 0.8) * 0.012 * (1 - walk));
  rig.torso.scale.setScalar(1 + breath * 0.004);
}

function handFor(index: number, { cheer, wave, point }: Actions): Hand {
  if (Math.max(cheer, index === 0 ? wave : 0) > 0.45) return "open";
  return index === 1 && point > 0.45 ? "pointing" : "relaxed";
}

function poseArms(rig: Rig, actions: Actions, time: number): void {
  const { walk, wave, read, point, cheer, think, carry } = actions;
  const swing = Math.sin(time * STEP_SPEED);
  const breath = Math.sin(time * 2.1);
  rig.arms.forEach(({ upper, fore, hands }, index) => {
    const isRight = index === 0;
    const opposite = isRight ? 1 : -1;
    const outwards = isRight ? -1 : 1;
    // shoulder x, y, z, then elbow x, z
    let pose = [0.55 * swing * opposite * walk, 0, outwards * (0.09 + breath * 0.008), -(0.22 + 0.28 * walk + 0.22 * walk * Math.max(0, -swing * opposite)), 0];
    const blend = (amount: number, target: number[]) => {
      pose = pose.map((angle, i) => lerp(angle, target[i], amount));
    };
    if (isRight) blend(carry, [0.02, 0, -0.16, -0.5, 0]);
    blend(read, [-0.6, -outwards * 0.12, outwards * 0.1, -1.25, -outwards * 0.35]);
    if (isRight) blend(wave, [-0.35, 0, outwards * 2.3, -0.15, outwards * (0.5 + Math.sin(time * 10) * 0.42)]);
    if (!isRight) blend(point, [-2.25 + Math.sin(time * 2.6) * 0.09, 0, 0.62, -0.12, 0]);
    if (isRight) blend(think, [-0.95, 0.5, -0.02, -2.05, 0.25]);
    blend(cheer, [-2.75 + Math.sin(time * 13) * 0.1, 0, outwards * 0.32, -0.3, 0]);
    upper.rotation.set(pose[0], pose[1], pose[2]);
    fore.rotation.set(pose[3], 0, pose[4]);
    const shown = handFor(index, actions);
    HANDS.forEach((name) => {
      hands[name].visible = name === shown;
    });
  });
}

function poseFace({ head }: Rig, { walk, wave, read, talk, point, cheer, think, nod, look }: Actions, time: number, blinkOffset: number): void {
  const swing = Math.sin(time * STEP_SPEED) * walk;
  head.node.rotation.set(
    read * 0.42 + nod * (0.1 + Math.sin(time * 5.2) * 0.1) - cheer * 0.25 - point * 0.18 - think * 0.16 + Math.sin(time * 2.1) * 0.01,
    look * 0.55 + swing * 0.05 + Math.sin(time * 0.6) * 0.03,
    Math.sin(time * 0.9 + 1) * 0.03 + think * 0.1,
  );
  const blink = Math.max(0, 1 - Math.abs(((time + blinkOffset) % BLINK_EVERY) - BLINK_HALF) / BLINK_HALF);
  head.eyes.forEach(({ side, pupil, socket, lid, brow }) => {
    pupil.position.x = look * 0.012;
    pupil.position.y = -0.003 - read * 0.014;
    socket.rotation.z = -side * (head.eyelidTilt + read * 0.15);
    lid.rotation.x = lerp(-0.78 + read * 0.62, 0.75, blink);
    brow.position.y = 0.088 + wave * 0.014 + cheer * 0.02 + read * 0.008 + talk * 0.006 * (1 + Math.sin(time * 4));
    brow.rotation.z = side * (-0.05 + wave * 0.06 - think * 0.14);
  });
  const speech = clamp(0.5 + 0.5 * Math.sin(time * 10) * Math.sin(time * 4.3 + 1), 0.16, 0.95);
  const openness = talk > 0.4 ? speech : Math.max(wave, cheer) > 0.5 ? 1 : 0;
  head.mouth.visible = openness > 0;
  head.smile.visible = openness === 0;
  if (openness) {
    head.mouth.scale.y = openness;
    head.mouth.position.y = 0.122 * (1 - openness);
  }
}

/** Plays actions on one character. Call it every frame with what he should be doing now. */
export function createActor(rig: Rig, blinkOffset = 0): (time: number, wanted: Partial<Actions>) => Actions {
  const current = { ...RESTING };
  let last = Number.NEGATIVE_INFINITY;
  return (time, wanted) => {
    const amount = fadeAmount(Math.abs(time - last));
    last = time;
    (Object.keys(RESTING) as (keyof Actions)[]).forEach((name) => {
      current[name] = lerp(current[name], wanted[name] ?? 0, amount);
    });
    poseLegs(rig, current, time);
    poseTorso(rig, current, time);
    poseArms(rig, current, time);
    poseFace(rig, current, time, blinkOffset);
    return current;
  };
}
