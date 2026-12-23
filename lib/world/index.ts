/**
 * The 3D world behind the homepage. React owns the words and buttons, this owns the picture.
 * `createWorld` is the only thing the page needs. It follows the scroll position by itself.
 */
import * as THREE from "three";
import { setDisplayFont, setPen } from "./kit";
import { PORTRAIT, type View } from "./labels";
import { createOverlay, type OverlayElements } from "./overlay";
import { createQualityGovernor } from "./quality";
import { createRoom, daylight } from "./room";
import { createShowcase, type ShowcaseProject } from "./showcase";
import { createMonitor, SCREEN } from "./story/monitor";
import { createStoryProps, fitHero, type HeroFit } from "./story/props";
import { between, clamp, DESK_WALK, easeInOut, easeOutBack, follow, mix, ROOM_OPENS_AT, storyScreen, TIMELINE_END } from "./timeline";

export interface WorldOptions extends OverlayElements {
  canvas: HTMLCanvasElement;
  /** The tall element whose scroll position drives the story. */
  track: HTMLElement;
  projects: readonly ShowcaseProject[];
  displayFont: string;
  reducedMotion: boolean;
  /** Called when a visitor clicks an object, or the empty room next to an open one. */
  onPick: (id: string | null) => void;
}

export interface World {
  /** Opens a project's object, or closes the open one. */
  open: (id: string | null) => void;
  /** Skips the easing after a jump, so the new place appears at once. */
  jumpTo: (now: number) => void;
  dispose: () => void;
}

const LONGEST_FRAME = 0.05;
/** Milliseconds between frames while nothing happens in the room. */
const RESTING_INTERVAL = 95;
/** Scrolling back this far closes an open project. */
const WALK_AWAY = 0.35;
const FIELD_OF_VIEW = 30;
const SUN = { night: "#a9b8ff", day: "#fff4de" };

function createLights() {
  const sky = new THREE.HemisphereLight("#ffffff", "#c9bfe8", 1.75);
  const sun = new THREE.DirectionalLight(SUN.day, 2.2);
  sun.position.set(-5, 9, 11);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 8, bottom: -6, near: 1, far: 34 });
  sun.shadow.bias = -0.0015;
  sun.shadow.normalBias = 0.03;
  const nightColour = new THREE.Color(SUN.night);
  return {
    sky,
    sun,
    dim(night: number) {
      sky.intensity = 1.75 - night * 0.75;
      sun.intensity = 2.2 - night * 1.1;
      sun.color.set(SUN.day).lerp(nightColour, night);
    },
  };
}

function createCameraRig() {
  const camera = new THREE.PerspectiveCamera(FIELD_OF_VIEW, 1, 0.1, 120);
  const lookAt = new THREE.Vector3();
  const position = new THREE.Vector3();
  const insideScreen = new THREE.Vector3();
  const screenCentre = new THREE.Vector3(0, SCREEN.height, SCREEN.depth);
  return {
    camera,
    /** Shows the whole room, walks along the desk on portrait screens, or flies into the monitor. */
    update(now: number, zoom: number, view: View, tilt: { x: number; y: number }) {
      const halfAngle = Math.tan(THREE.MathUtils.degToRad(FIELD_OF_VIEW / 2));
      const wholeDesk = view.portrait ? 17.5 : Math.max(14.6, 8.1 / (halfAngle * camera.aspect));
      const roomBuilt = easeInOut(between(now, 5.35, 6));
      const walk = view.portrait ? (between(now, ROOM_OPENS_AT, TIMELINE_END) * 2 - 1) * DESK_WALK * between(now, 10.2, 11) : 0;
      position.set(tilt.x * 0.35 + walk, 1.75 - tilt.y * 0.18 + (view.portrait ? 0.1 : 0), mix(14.6, wholeDesk, roomBuilt));
      lookAt.set(walk, view.portrait ? 1 : 1.45, 0);
      const fillsView = Math.min(SCREEN.halfHeight / halfAngle, SCREEN.halfWidth / (halfAngle * camera.aspect));
      insideScreen.set(0, SCREEN.height, SCREEN.depth + fillsView);
      camera.position.copy(position.lerp(insideScreen, zoom));
      camera.lookAt(lookAt.lerp(screenCentre, zoom));
    },
    /** Slides the picture away from the project's details. */
    shift(focus: number, { width, height, portrait }: View) {
      if (focus <= 0.001) camera.clearViewOffset();
      else if (portrait) camera.setViewOffset(width, height, 0, height * 0.25 * focus, width, height);
      else camera.setViewOffset(width, height, width * 0.21 * focus, 0, width, height);
      camera.updateMatrixWorld();
    },
  };
}

/** Draws everything once while the first screen is showing, so nothing stutters later. */
async function warmUp(renderer: THREE.WebGLRenderer, scenes: { scene: THREE.Scene; camera: THREE.Camera; target: THREE.WebGLRenderTarget | null }[]): Promise<void> {
  const showAll = (scene: THREE.Scene) => {
    const hidden: THREE.Object3D[] = [];
    const culled: THREE.Object3D[] = [];
    scene.traverse((node) => {
      if (!node.visible) hidden.push(node);
      if (node.frustumCulled) culled.push(node);
      node.visible = true;
      node.frustumCulled = false;
    });
    return () => {
      hidden.forEach((node) => {
        node.visible = false;
      });
      culled.forEach((node) => {
        node.frustumCulled = true;
      });
    };
  };
  const compiling = scenes.map(({ scene, camera, target }) => {
    const restore = showAll(scene);
    renderer.setRenderTarget(target);
    const done = renderer.compileAsync(scene, camera);
    renderer.setRenderTarget(null);
    restore();
    return done;
  });
  await Promise.race([Promise.all(compiling), new Promise((resolve) => setTimeout(resolve, 4000))]);
  scenes.forEach(({ scene, camera, target }) => {
    const restore = showAll(scene);
    renderer.shadowMap.needsUpdate = true;
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    restore();
  });
}

/** Builds the world and starts drawing it. Rejects when the browser has no WebGL. */
export async function createWorld(options: WorldOptions): Promise<World> {
  const { canvas, track, stage, reducedMotion, onPick } = options;
  setDisplayFont(options.displayFont);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  const lights = createLights();
  const room = createRoom();
  const monitor = createMonitor();
  const props = createStoryProps();
  const showcase = createShowcase(options.projects);
  const cameraRig = createCameraRig();
  const overlay = createOverlay(options);
  const quality = createQualityGovernor();
  const { camera } = cameraRig;
  room.root.add(monitor.display, monitor.keyboard, showcase.root);
  scene.add(lights.sky, lights.sun, room.root, ...props.roots, ...showcase.backdrop);

  const portraitScreen = window.matchMedia(PORTRAIT);
  let view: View = { width: 0, height: 0, portrait: false };
  let hero: HeroFit = { height: 0.75, scale: 1 };
  /** Pixels of scrolling per unit of the timeline. */
  let screen = window.innerHeight;
  let now = 0;
  const pointer = { x: 0, y: 0 };
  const tilt = { x: 0, y: 0 };
  /** Frames that must redraw their shadows, after a change of size or a jump. */
  let staleFrames = 2;
  let townTick = 0;
  /** Resizing clears the canvas, so a change of sharpness waits for the next drawing. */
  let sharpnessChanged = false;
  let disposed = false;

  const resize = () => {
    const { clientWidth: width, clientHeight: height } = canvas;
    const portrait = portraitScreen.matches;
    if (!sharpnessChanged && width === view.width && height === view.height && portrait === view.portrait) return;
    sharpnessChanged = false;
    const aspect = width / height;
    view = { width, height, portrait };
    screen = storyScreen(track);
    hero = fitHero(view, overlay.introHeight());
    const sharpest = width * height > 2.2e6 ? 1.25 : view.portrait ? 2 : 1.75;
    const pixelRatio = Math.min(window.devicePixelRatio || 1, sharpest) * quality.scale;
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(width, height, false);
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    monitor.resize(Math.round(clamp(Math.max(width, height * 1.34) * pixelRatio, 800, 1600)), quality.scale < 0.8 ? 2 : 4);
    staleFrames = 2;
  };

  const scrolled = () => clamp(-track.getBoundingClientRect().top / screen, 0, TIMELINE_END);

  const updateMonitor = (time: number, zoom: number) => {
    [monitor.display, monitor.keyboard].forEach((node, i) => {
      const arrival = between(now, 5.65 + i * 0.12, 6.05 + i * 0.1);
      node.visible = arrival > 0;
      node.position.y = i * 0.08 + (1 - (arrival < 1 ? easeOutBack(arrival) : 1)) * 9;
    });
    monitor.setScreen(between(now, 6.05, 6.35), zoom);
    const watched = zoom > 0.002 || now < 6.6;
    // From across the room the small screen can move a little less often.
    if (now <= 5.9 || showcase.openId || (!watched && ++townTick % 9 !== 0)) return;
    renderer.shadowMap.needsUpdate = true;
    monitor.draw(renderer, {
      time,
      meeting: between(now, 6.75, 8.35),
      lesson: now > 10.2 ? 1 : between(now, 8.75, 10.05),
      portrait: view.portrait,
      aspect: view.width / view.height,
    });
  };

  const draw = (seconds: number, delta: number, shadowsChange: boolean) => {
    resize();
    const goal = scrolled();
    now += (goal - now) * (reducedMotion ? 1 : follow(7, delta));
    if (Math.abs(goal - now) < 0.0004) now = goal;
    tilt.x += (pointer.x - tilt.x) * follow(4.5, delta);
    tilt.y += (pointer.y - tilt.y) * follow(4.5, delta);
    const time = reducedMotion ? 0 : seconds;
    const zoom = easeInOut(between(now, 6.45, 7.05)) * (1 - easeInOut(between(now, 10.2, 10.95)));

    if (showcase.openId && now < ROOM_OPENS_AT - WALK_AWAY) onPick(null);
    overlay.updateStory(now);
    props.update({ now, time, view, camera, tilt, hero });
    room.update(now);
    lights.dim(easeInOut(between(now, 5.35, 6)) * (1 - daylight(now)));
    cameraRig.update(now, zoom, view, tilt);
    updateMonitor(time, zoom);
    showcase.updateFocus(delta, reducedMotion);
    cameraRig.shift(showcase.focus, view);
    const frame = { now, time, delta, view, camera, tilt, reducedMotion };
    showcase.update(frame);
    overlay.updateTags(showcase.tags(frame));

    setPen(view.width, view.height, view.portrait ? 2.5 : 3.3, view.portrait ? 1.4 : 1.9, time);
    renderer.shadowMap.needsUpdate = zoom < 0.98 && (shadowsChange || staleFrames > 0);
    if (staleFrames > 0) staleFrames -= 1;
    renderer.render(scene, camera);

    const anchors = showcase.anchors(view, camera);
    overlay.updateLabels(view, anchors && showcase.openId ? { ...anchors, anchors: showcase.labelAnchors(showcase.openId) } : null);
  };

  const objectUnder = (event: MouseEvent): string | null => {
    const box = stage.getBoundingClientRect();
    return showcase.pick(new THREE.Vector2(((event.clientX - box.left) / view.width) * 2 - 1, 1 - ((event.clientY - box.top) / view.height) * 2), camera);
  };
  const onPointerMove = (event: PointerEvent) => {
    pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
    pointer.y = (event.clientY / window.innerHeight) * 2 - 1;
    showcase.hoverId = now > ROOM_OPENS_AT && !showcase.openId && event.target === canvas ? objectUnder(event) : null;
    canvas.style.cursor = showcase.hoverId ? "pointer" : "";
  };
  const onClick = (event: MouseEvent) => {
    if (now < ROOM_OPENS_AT) return;
    const id = objectUnder(event);
    if (showcase.openId ? id !== showcase.openId : id) onPick(showcase.openId ? null : id);
  };

  let lastDraw = 0;
  let quietFrames = 0;
  const loop = (milliseconds: number) => {
    if (disposed) return;
    requestAnimationFrame(loop);
    if (document.hidden || stage.getBoundingClientRect().bottom <= 0) {
      lastDraw = milliseconds;
      return;
    }
    const scrolling = Math.abs(scrolled() - now) > 0.0005;
    const tilting = Math.abs(pointer.x - tilt.x) + Math.abs(pointer.y - tilt.y) > 0.004;
    const resized = canvas.clientWidth !== view.width || canvas.clientHeight !== view.height;
    quietFrames = scrolling || tilting || resized || sharpnessChanged || staleFrames > 0 || showcase.moving ? 0 : quietFrames + 1;
    const resting = quietFrames >= 6 && now > ROOM_OPENS_AT && !showcase.openId;
    const gap = milliseconds - lastDraw;
    if (resting && gap < RESTING_INTERVAL) return;
    lastDraw = milliseconds;
    draw(milliseconds / 1000, Math.min(LONGEST_FRAME, gap / 1000 || 0.016), now < 11.05 || scrolling || showcase.shadowsChange);
    if (!resting && quality.report(gap)) sharpnessChanged = true;
  };

  draw(0, LONGEST_FRAME, true);
  await warmUp(renderer, [
    { scene, camera, target: null },
    { ...monitor.town, target: monitor.target },
  ]);
  staleFrames = 2;
  draw(0, LONGEST_FRAME, true);
  window.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("click", onClick);
  lastDraw = performance.now();
  requestAnimationFrame(loop);

  return {
    open(id) {
      showcase.openId = id;
      showcase.hoverId = null;
    },
    jumpTo(moment) {
      now = clamp(moment, 0, TIMELINE_END);
      staleFrames = 2;
    },
    dispose() {
      disposed = true;
      window.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("click", onClick);
      monitor.target.dispose();
      renderer.dispose();
    },
  };
}
