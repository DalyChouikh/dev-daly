/** Runs in the browser that scripts/object-pictures.ts opens: draws one closed object per canvas. */
import * as THREE from "three";
import { ROOM_OBJECT_IDS } from "@/lib/world/catalogue";
import { boundsOf, setPen } from "@/lib/world/kit";
import { OBJECT_BUILDERS } from "@/lib/world/objects";

const SIZE = 240;
const DISTANCE = 12;
/** Share of the picture the object fills. */
const FILL = 0.94;

/** The first row from the bottom that has anything drawn on it, in pixels. */
function emptyRowsBelow(context: CanvasRenderingContext2D): number {
  const { data } = context.getImageData(0, 0, SIZE, SIZE);
  let row = SIZE - 1;
  while (row > 0 && !data.subarray(row * SIZE * 4, (row + 1) * SIZE * 4).some((value, index) => index % 4 === 3 && value > 0)) row -= 1;
  return SIZE - 1 - row;
}

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(2);
renderer.setSize(SIZE, SIZE);
setPen(SIZE * 2, SIZE * 2, 5, 3, 0);

for (const id of ROOM_OBJECT_IDS) {
  const scene = new THREE.Scene();
  const sun = new THREE.DirectionalLight("#fff4de", 2.2);
  sun.position.set(-5, 9, 11);
  const { root } = OBJECT_BUILDERS[id]();
  root.rotation.y = 0.2;
  scene.add(new THREE.HemisphereLight("#ffffff", "#c9bfe8", 1.75), sun, root);
  const bounds = boundsOf(root);
  const size = bounds.getSize(new THREE.Vector3());
  const centre = bounds.getCenter(new THREE.Vector3());
  const view = Math.max(size.x, size.y) / FILL;
  const camera = new THREE.PerspectiveCamera(THREE.MathUtils.radToDeg(2 * Math.atan(view / 2 / DISTANCE)), 1, 0.1, 50);
  camera.position.set(centre.x, centre.y + 0.8, bounds.max.z + DISTANCE);
  camera.lookAt(centre);
  renderer.render(scene, camera);
  const picture = document.createElement("canvas");
  picture.id = id;
  picture.width = SIZE;
  picture.height = SIZE;
  const context = picture.getContext("2d");
  if (!context) throw new Error("This browser cannot draw pictures");
  context.drawImage(renderer.domElement, 0, 0, SIZE, SIZE);
  // Every object stands on the bottom edge, so it can stand on a shelf in the admin.
  const drop = emptyRowsBelow(context);
  context.clearRect(0, 0, SIZE, SIZE);
  context.drawImage(renderer.domElement, 0, drop, SIZE, SIZE);
  document.body.append(picture);
}
