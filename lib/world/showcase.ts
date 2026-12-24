/** The project objects in the room: placing them, picking them, and opening one at a time. */
import * as THREE from "three";
import { isInDrawer, ROOM_SPOTS, type RoomObjectId, type RoomSpotId, type Spot } from "./catalogue";
import { boundsOf, createOpening, INK, type Opening } from "./kit";
import type { View } from "./labels";
import { OBJECT_BUILDERS, type RoomObject } from "./objects";
import { between, clamp, DESK_WALK, drawerAt, easeInOut, easeOutBack, follow, mix, ROOM_OPENS_AT } from "./timeline";

/** What the 3D room needs to know about a project. */
export interface ShowcaseProject {
  id: string;
  object: RoomObjectId;
  spot: RoomSpotId;
  colour: string;
}

/** An open object floats this far in front of the camera. */
const CLOSE_UP = 8.4;
/** Share of the screen an open object may fill, so big and small objects look equally large. */
const CLOSE_UP_SHARE = {
  landscape: { width: 0.47, height: 0.66 },
  portrait: { width: 0.86, height: 0.36 },
};
const BACKDROP_DISTANCE = 10.6;

interface Exhibit {
  project: ShowcaseProject;
  object: RoomObject;
  open: Opening;
  holder: THREE.Group;
  hitBox: THREE.Mesh;
  home: THREE.Vector3;
  turn: number;
  /** It comes out of the drawer instead of falling into place. */
  inDrawer: boolean;
  /** Centre of the open object, seen from its own origin. */
  openCentre: THREE.Vector3;
  openSize: THREE.Vector3;
  /** How far the open object reaches towards the viewer. */
  openReach: number;
  openness: number;
  hover: number;
  /** True while its idle movement needs every frame. */
  busy: boolean;
}

export interface ShowcaseFrame {
  now: number;
  time: number;
  delta: number;
  view: View;
  camera: THREE.PerspectiveCamera;
  tilt: { x: number; y: number };
  reducedMotion: boolean;
}

export interface TagPosition {
  id: string;
  x: number;
  y: number;
  visible: boolean;
  highlighted: boolean;
}

export interface Showcase {
  root: THREE.Group;
  /** The coloured circle that wipes over the room. It lives outside the room's group. */
  backdrop: THREE.Object3D[];
  openId: string | null;
  hoverId: string | null;
  /** 0 when the room is shown, 1 when a project fills the stage. */
  readonly focus: number;
  readonly moving: boolean;
  /** True while an object makes a quick idle movement. */
  readonly busy: boolean;
  /** True while something still changes that casts a shadow. */
  readonly shadowsChange: boolean;
  updateFocus: (delta: number, reducedMotion: boolean) => void;
  update: (frame: ShowcaseFrame) => void;
  tags: (frame: ShowcaseFrame) => TagPosition[];
  /** Id of the object under a point given in device coordinates (-1 to 1). */
  pick: (pointer: THREE.Vector2, camera: THREE.Camera) => string | null;
  /** Screen positions of the parts that carry labels on the open object. */
  anchors: (view: View, camera: THREE.Camera) => { opacity: number; points: Record<string, { x: number; y: number }> } | null;
  labelAnchors: (id: string) => RoomObject["anchors"];
}

function createExhibit(project: ShowcaseProject): Exhibit {
  const object = OBJECT_BUILDERS[project.object]();
  const open = createOpening(object.root);
  const { position, turn }: Spot = ROOM_SPOTS[project.spot];
  const holder = new THREE.Group();
  holder.add(object.root);
  holder.position.set(...position);
  const closed = boundsOf(object.root);
  const size = closed.getSize(new THREE.Vector3());
  const hitBox = new THREE.Mesh(new THREE.BoxGeometry(size.x, size.y, size.z), new THREE.MeshBasicMaterial({ visible: false }));
  hitBox.position.copy(closed.getCenter(new THREE.Vector3()).sub(holder.position));
  hitBox.name = project.id;

  open(1);
  const opened = boundsOf(object.root);
  const openSize = opened.getSize(new THREE.Vector3());
  open(0);

  holder.rotation.y = turn;
  holder.add(hitBox);
  return {
    project,
    object,
    open,
    holder,
    hitBox,
    home: holder.position.clone(),
    turn,
    inDrawer: isInDrawer(project.spot),
    openCentre: opened.getCenter(new THREE.Vector3()).sub(holder.position),
    openSize,
    openReach: opened.max.z - holder.position.z,
    openness: 0,
    hover: 0,
    busy: false,
  };
}

/** Largest scale at which a length still fits, knowing that its front comes closer and so looks bigger. */
const fittingScale = (length: number, reach: number, room: number) => room / (length + (room * reach) / CLOSE_UP);

const toScreen = (point: THREE.Vector3, { width, height }: View) => ({ x: ((point.x + 1) / 2) * width, y: ((1 - point.y) / 2) * height });

export function createShowcase(projects: readonly ShowcaseProject[]): Showcase {
  const exhibits = projects.map(createExhibit);
  const root = new THREE.Group();
  exhibits.forEach(({ holder }) => root.add(holder));
  const circle = new THREE.CircleGeometry(1, 72);
  const wipe = new THREE.Mesh(circle, new THREE.MeshBasicMaterial({ color: "#ffffff", toneMapped: false }));
  const rim = new THREE.Mesh(circle, new THREE.MeshBasicMaterial({ color: INK }));
  wipe.visible = rim.visible = false;

  const raycaster = new THREE.Raycaster();
  const closeUp = new THREE.Vector3();
  const point = new THREE.Vector3();
  const forward = new THREE.Vector3();
  const bounds = new THREE.Box3();
  let focus = 0;
  let lastOpened: string | null = null;

  /** The ones that fall do so one after the other, from left to right. */
  const falling = exhibits.filter(({ inDrawer }) => !inDrawer);
  /** They start after the last stop of the story, so no swipe ends with one in the air. */
  const arrivalOf = (exhibit: Exhibit, now: number, portrait: boolean) => {
    if (exhibit.inDrawer) return drawerAt(now, portrait).risen;
    const turn = falling.indexOf(exhibit) * 0.04;
    return between(now, 10.85 + turn, 11.2 + turn);
  };
  const find = (id: string | null) => exhibits.find(({ project }) => project.id === id);

  const updateExhibit = (exhibit: Exhibit, frame: ShowcaseFrame) => {
    const { now, time, delta, view, camera, tilt, reducedMotion } = frame;
    const { holder, home, turn, inDrawer, openCentre, openSize, openReach } = exhibit;
    const isOpen = exhibit.project.id === showcase.openId;
    const arrival = arrivalOf(exhibit, now, view.portrait);
    // "Open the next one" can reach an object before it has landed.
    holder.visible = arrival > 0 || isOpen;
    exhibit.openness += ((isOpen ? 1 : 0) - exhibit.openness) * (reducedMotion ? 1 : follow(isOpen ? 3.4 : 6, delta));
    if (!isOpen && exhibit.openness < 0.002) exhibit.openness = 0;
    exhibit.hover += ((showcase.hoverId === exhibit.project.id ? 1 : 0) - exhibit.hover) * follow(11, delta);

    const lift = clamp(exhibit.openness * 1.6);
    const liftEased = easeInOut(lift);
    const visibleHeight = 2 * CLOSE_UP * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const share = CLOSE_UP_SHARE[view.portrait ? "portrait" : "landscape"];
    const closeUpScale = Math.min(
      fittingScale(openSize.x, openReach, visibleHeight * camera.aspect * share.width),
      fittingScale(openSize.y, openReach, visibleHeight * share.height),
    );
    closeUp.set(0, 0, -CLOSE_UP).applyQuaternion(camera.quaternion).add(camera.position);
    closeUp.x -= openCentre.x * closeUpScale;
    closeUp.y -= openCentre.y * closeUpScale;

    holder.position.copy(home);
    const landed = arrival < 1 ? easeOutBack(arrival) : 1;
    holder.position.y += (inDrawer ? 0 : (1 - landed) * 7) + exhibit.hover * 0.12 * (1 - lift);
    holder.position.lerp(closeUp, liftEased);
    if (isOpen) holder.position.y += Math.sin(time * 1.3) * 0.04;
    holder.scale.setScalar(mix(1, closeUpScale, liftEased));
    // Pressed flat in the drawer, it springs up as soon as there is room.
    if (inDrawer) holder.scale.y *= mix(Math.max(0.02, landed), 1, liftEased);
    holder.rotation.set(
      lift * 0.1,
      mix(turn, 0, lift) + lift * (tilt.x * 0.35 + Math.sin(time * 0.6) * 0.06),
      exhibit.hover * Math.sin(time * 14) * 0.035 * (1 - lift),
    );
    const apart = clamp(exhibit.openness * 1.5 - 0.5);
    exhibit.open(apart);
    exhibit.object.animate?.(time, apart);
    const inSight = isOpen || (holder.visible && (!view.portrait || Math.abs(home.x - camera.position.x) < DESK_WALK / 2));
    exhibit.busy = inSight && (exhibit.object.isBusy?.(time) ?? false);
  };

  const updateBackdrop = ({ camera }: ShowcaseFrame) => {
    const exhibit = find(showcase.openId ?? lastOpened);
    wipe.visible = rim.visible = Boolean(exhibit) && focus > 0.004;
    if (!exhibit || !wipe.visible) {
      lastOpened = null;
      return;
    }
    lastOpened = exhibit.project.id;
    wipe.material.color.set(exhibit.project.colour);
    forward.set(0, 0, -1).applyQuaternion(camera.quaternion);
    point.copy(exhibit.home).setY(exhibit.home.y + 0.6).sub(camera.position);
    point.multiplyScalar(BACKDROP_DISTANCE / point.dot(forward)).add(camera.position);
    const radius = focus ** 1.5 * 13;
    wipe.position.copy(point);
    rim.position.copy(point).addScaledVector(forward, 0.05);
    wipe.quaternion.copy(camera.quaternion);
    rim.quaternion.copy(camera.quaternion);
    wipe.scale.setScalar(radius);
    rim.scale.setScalar(radius + 0.09);
  };

  const showcase: Showcase = {
    root,
    backdrop: [wipe, rim],
    openId: null,
    hoverId: null,
    get focus() {
      return focus;
    },
    get moving() {
      return (
        Math.abs((showcase.openId ? 1 : 0) - focus) > 0.002 ||
        showcase.hoverId !== null ||
        exhibits.some(({ openness, hover }) => (openness > 0.001 && openness < 0.995) || hover > 0.01)
      );
    },
    get busy() {
      return exhibits.some(({ busy }) => busy);
    },
    get shadowsChange() {
      return exhibits.some(({ openness, hover }) => (openness > 0.001 && openness < 0.995) || (hover > 0.01 && hover < 0.98));
    },
    updateFocus(delta, reducedMotion) {
      focus += ((showcase.openId ? 1 : 0) - focus) * (reducedMotion ? 1 : follow(6, delta));
    },
    update(frame) {
      exhibits.forEach((exhibit) => updateExhibit(exhibit, frame));
      updateBackdrop(frame);
    },
    tags({ now, view, camera }) {
      return exhibits.map((exhibit) => {
        const { project } = exhibit;
        const { tag }: Spot = ROOM_SPOTS[project.spot];
        point.set(...tag).project(camera);
        return {
          id: project.id,
          ...toScreen(point, view),
          visible: arrivalOf(exhibit, now, view.portrait) >= 1 && focus < 0.4 && now > ROOM_OPENS_AT,
          highlighted: showcase.hoverId === project.id,
        };
      });
    },
    pick(pointer, camera) {
      raycaster.setFromCamera(pointer, camera);
      const hit = raycaster.intersectObjects(exhibits.map(({ hitBox }) => hitBox), false)[0];
      return hit?.object.name ?? null;
    },
    anchors(view, camera) {
      const exhibit = find(showcase.openId);
      if (!exhibit) return null;
      const points = Object.fromEntries(
        Object.entries(exhibit.object.anchors).map(([id, { node }]) => {
          boundsOf(node, bounds).getCenter(point);
          return [id, toScreen(point.project(camera), view)];
        }),
      );
      return { opacity: clamp(exhibit.openness * 6 - 5), points };
    },
    labelAnchors: (id) => find(id)?.object.anchors ?? {},
  };
  return showcase;
}
