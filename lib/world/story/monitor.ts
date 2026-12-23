/** The old computer on the desk. Its screen shows the town, drawn in a second pass. */
import * as THREE from "three";
import { box, createCanvas, cylinder, FACING, group, INK, panel, part, picture, setPen, slab } from "../kit";
import { BEIGE, DARK_BEIGE } from "./gadgets";
import { createTown, type TownFrame } from "./town";

/** Centre and size of the glass, so the camera can fly into it. */
export const SCREEN = { height: 1.78, depth: 0.37, halfHeight: 1.045, halfWidth: 1.39 } as const;

function createScreenMaterial(texture: THREE.Texture): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { map: { value: texture }, power: { value: 0 }, zoom: { value: 0 } },
    vertexShader: `
varying vec2 spot;
void main() {
  spot = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
}`,
    // Switches on like a tube: a dot, a line, then the picture. Scan lines fade when the camera is inside.
    fragmentShader: `
uniform sampler2D map;
uniform float power, zoom;
varying vec2 spot;
void main() {
  vec2 centre = spot - .5;
  float line = smoothstep(0., .5, power);
  float full = smoothstep(.35, 1., power);
  float lit = step(abs(centre.y), max(.004, full * .5)) * step(abs(centre.x), line * .5);
  vec3 colour = texture2D(map, spot).rgb;
  float scan = mix(.80 + .2 * sin(spot.y * 700.), .97 + .03 * sin(spot.y * 1500.), zoom);
  float vignette = 1. - dot(centre, centre) * mix(.9, .25, zoom);
  colour = mix(colour * scan * vignette, vec3(.9, 1., 1.), (1. - full) * .8);
  gl_FragColor = vec4(mix(vec3(.018, .02, .04), colour, lit), 1.);
#include <colorspace_fragment>
}`,
  });
}

function createCase(screen: THREE.Material): THREE.Group {
  const back = new THREE.CylinderGeometry(1.05, 1.95, 1.3, 4, 1).rotateY(Math.PI / 4).rotateX(-Math.PI / 2).scale(1.12, 0.9, 1);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 2.1), screen);
  glass.position.set(0, SCREEN.height, 0.72);
  return group([
    part(panel("monitor front", 3.4, 2.75, 0.5, 0.12, [[0, 0.12, 2.8, 2.1, 0.08]]), BEIGE, { position: [0, 1.66, 0.6] }),
    part(back, DARK_BEIGE, { position: [0, 1.66, -0.28] }),
    part(box(2.84, 2.14, 0.06), INK, { position: [0, SCREEN.height, 0.66], creases: false, outline: false }),
    glass,
    part(cylinder(0.07, 0.07, 0.08, 14), "#36c275", { position: [1.35, 0.48, 0.86], rotation: FACING }),
    part(slab(0.5, 0.09, 0.04, 0.04), DARK_BEIGE, { position: [-1.2, 0.48, 0.86] }),
    part(cylinder(0.6, 0.85, 0.3, 30), DARK_BEIGE, { position: [0, 0.16, 0.2] }),
  ]);
}

function createKeyboard(): THREE.Group {
  const { context: g, texture } = createCanvas(640, 220);
  g.fillStyle = BEIGE;
  g.fillRect(0, 0, 640, 220);
  g.strokeStyle = INK;
  g.lineWidth = 3;
  for (let row = 0; row < 4; row++) {
    for (let column = 0; column < 14; column++) {
      const underSpaceBar = row === 3 && column > 4 && column < 9;
      if (underSpaceBar) continue;
      const isSpaceBar = row === 3 && column === 4;
      g.fillStyle = "#fff8e2";
      g.beginPath();
      g.roundRect(14 + column * 44, 14 + row * 50, isSpaceBar ? 212 : 36, 42, 6);
      g.fill();
      g.stroke();
    }
  }
  const lyingDown = [-Math.PI / 2, 0, 0] as const;
  return group([
    part(box(2.7, 0.14, 0.95), BEIGE),
    picture(2.66, 0.91, texture, { position: [0, 0.073, 0], rotation: lyingDown }),
    part(slab(0.42, 0.62, 0.2, 0.2), BEIGE, { position: [1.85, 0.02, 0], rotation: lyingDown }),
  ]);
}

export interface Monitor {
  display: THREE.Group;
  keyboard: THREE.Group;
  town: { scene: THREE.Scene; camera: THREE.Camera };
  target: THREE.WebGLRenderTarget;
  /** `power` switches the tube on, `zoom` is 1 when the camera is inside the screen. */
  setScreen: (power: number, zoom: number) => void;
  resize: (width: number, samples: number) => void;
  /** Draws the next picture of the town onto the glass. */
  draw: (renderer: THREE.WebGLRenderer, frame: TownFrame) => void;
}

export function createMonitor(): Monitor {
  const town = createTown();
  const target = new THREE.WebGLRenderTarget(1600, 1200, { samples: 4, type: THREE.HalfFloatType });
  const material = createScreenMaterial(target.texture);
  const display = group([createCase(material)], { position: [0, 0, -0.35] });
  const keyboard = group([createKeyboard()], { position: [0.05, 0.08, 1.05], scale: 0.86 });
  return {
    display,
    keyboard,
    town,
    target,
    setScreen(power, zoom) {
      material.uniforms.power.value = power;
      material.uniforms.zoom.value = zoom;
    },
    resize(width, samples) {
      target.samples = samples;
      target.setSize(width, Math.round(width * 0.75));
    },
    draw(renderer, frame) {
      town.update(frame);
      setPen(target.width, target.height, target.width / 320, target.width / 470, frame.time);
      renderer.setRenderTarget(target);
      renderer.render(town.scene, town.camera);
      renderer.setRenderTarget(null);
    },
  };
}
