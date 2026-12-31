import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {
  cameraElevation,
  cameraDistance,
  cameraFov,
  cameraTargetY,
  RING_VIEW,
  RING_MODEL,
  ringCorners,
  ringRopes,
  type RingLayer,
} from '../../src/scenes/three/ring3d';
import {
  FASTENER,
  GOLD_TRIM,
  PAD_TRIM,
  ROPE_ROUGHNESS,
  ROPE_TIE,
  STEEL,
  ropeColour,
  ropeTies,
  wovenCanvasPixels,
} from './materials';

const material = (colour: number, roughness = 0.72, metalness = 0) =>
  new THREE.MeshStandardMaterial({ color: colour, roughness, metalness });

/** Woven canvas texture for the mat top, generated from the ported material. */
function canvasMaterial() {
  const size = 256;
  const texture = new THREE.DataTexture(wovenCanvasPixels(size), size, size);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 2);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return new THREE.MeshStandardMaterial({ map: texture, roughness: 0.95 });
}
const mats = {
  canvas: canvasMaterial(),
  border: material(0x3c6386, 0.88),
  apron: material(0x182b46, 0.84),
  edge: material(0x587997, 0.82),
  goldTrim: material(GOLD_TRIM.colour, GOLD_TRIM.roughness, GOLD_TRIM.metalness),
  padTrim: material(PAD_TRIM.colour, PAD_TRIM.roughness),
  steel: material(STEEL.colour, STEEL.roughness, STEEL.metalness),
  padRed: material(0x932d42, 0.66),
  padBlue: material(0x244f87, 0.66),
  ropeTie: material(ROPE_TIE.colour, ROPE_TIE.roughness),
  fastener: material(FASTENER.colour, FASTENER.roughness, FASTENER.metalness),
  floor: material(0x26313c, 0.92),
  wall: material(0x202d3e, 0.94),
  panelling: material(0x30405a, 0.88),
  strut: material(0x465269, 0.62, 0.18),
  rubber: material(0x151e2a, 0.95),
};
function mesh(
  parent: THREE.Group,
  geometry: THREE.BufferGeometry,
  mat: THREE.Material,
  [x, y, z]: readonly [number, number, number]
) {
  const part = new THREE.Mesh(geometry, mat);
  part.position.set(x, y, z);
  part.castShadow = true;
  part.receiveShadow = true;
  parent.add(part);
  return part;
}
function box(
  parent: THREE.Group,
  w: number,
  h: number,
  d: number,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  rounded = 0
) {
  return mesh(parent, rounded ? new RoundedBoxGeometry(w, h, d, 3, rounded) : new THREE.BoxGeometry(w, h, d), mat, [
    x,
    y,
    z,
  ]);
}
function tube(
  parent: THREE.Group,
  a: readonly [number, number, number],
  b: readonly [number, number, number],
  radius: number,
  mat: THREE.Material
) {
  const start = new THREE.Vector3(...a),
    end = new THREE.Vector3(...b),
    direction = end.clone().sub(start);
  const centre = start.clone().add(end).multiplyScalar(0.5);
  const part = mesh(parent, new THREE.CylinderGeometry(radius, radius, direction.length(), 12), mat, [
    centre.x,
    centre.y,
    centre.z,
  ]);
  part.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
  return part;
}
function gym(parent: THREE.Group) {
  // A small, believable training venue: slate concrete, acoustic wall panels, steel framing and light bars.
  box(parent, 14, 0.12, 14, mats.floor, 0, -0.34, 0);
  box(parent, 14, 4.8, 0.18, mats.wall, 0, 2.15, -6.0);
  box(parent, 14, 1.1, 0.2, mats.panelling, 0, 0.29, -5.88);
  for (const x of [-6, -3, 0, 3, 6]) {
    box(parent, 0.09, 4.7, 0.17, mats.strut, x, 2.15, -5.78);
    box(parent, 0.18, 0.1, 0.34, mats.rubber, x, 0.25, -5.65);
  }
  box(parent, 14, 0.08, 0.15, mats.strut, 0, 1.0, -5.72);
  box(parent, 14, 0.09, 0.17, mats.strut, 0, 3.65, -5.72);
  // The centre panel is a subdued architectural feature, not a competing bright backdrop.
  box(parent, 2.7, 1.05, 0.06, mats.rubber, 0, 1.85, -5.72, 0.04);
  box(parent, 2.58, 0.93, 0.025, mats.panelling, 0, 1.85, -5.677, 0.02);
  const lamp = new THREE.MeshStandardMaterial({
    color: 0xffe1b0,
    emissive: 0xe9be8a,
    emissiveIntensity: 0.8,
    roughness: 0.46,
  });
  for (const x of [-3.9, 0, 3.9]) {
    box(parent, 1.8, 0.2, 0.3, mats.rubber, x, 2.68, -5.7, 0.04);
    box(parent, 1.6, 0.07, 0.1, lamp, x, 2.61, -5.5, 0.02);
  }
  // Low padded benches against the far wall establish genuine gym scale and depth.
  for (const x of [-4.4, 4.4]) {
    box(parent, 1.8, 0.1, 0.45, mats.rubber, x, 0.21, -4.8, 0.03);
    for (const s of [-0.7, 0.7]) box(parent, 0.08, 0.4, 0.36, mats.strut, x + s, -0.03, -4.8);
  }
}
function platform(parent: THREE.Group) {
  const { platformWidth: w, platformDepth: d, platformHeight: h } = RING_MODEL;
  box(parent, w, h, d, mats.apron, 0, -h / 2, 0, 0.045);
  box(parent, w + 0.025, 0.06, d + 0.025, mats.border, 0, -0.02, 0, 0.035);
  // Gold trim line around the apron, just under the canvas border.
  box(parent, w + 0.04, 0.03, d + 0.04, mats.goldTrim, 0, -0.07, 0, 0.012);
  box(parent, w - 0.13, 0.018, d - 0.13, mats.canvas, 0, 0.01, 0, 0.015);
  // Geometric stitching and a reinforced apron hem; not an illustration pasted onto the ring.
  box(parent, w - 0.12, 0.025, 0.018, mats.edge, 0, -h + 0.034, d / 2 + 0.007);
  for (const x of [-1.55, -0.78, 0.78, 1.55]) box(parent, 0.018, h - 0.08, 0.014, mats.edge, x, -h / 2, d / 2 + 0.006);
}
export function buildRingScene() {
  const scene = new THREE.Scene();
  const layers = { base: new THREE.Group(), front: new THREE.Group(), posts: new THREE.Group() } satisfies Record<
    RingLayer,
    THREE.Group
  >;
  scene.add(...Object.values(layers));
  gym(layers.base);
  platform(layers.base);
  for (const rope of ringRopes())
    tube(
      layers[rope.layer],
      rope.from,
      rope.to,
      RING_MODEL.ropeRadius,
      material(ropeColour(rope.height), ROPE_ROUGHNESS)
    );
  for (const tie of ropeTies()) box(layers[tie.layer], ...tie.size, mats.ropeTie, ...tie.at);
  for (const corner of ringCorners()) {
    const { x, z } = corner,
      parent = layers[corner.layer];
    tube(parent, [x, -RING_MODEL.platformHeight, z], [x, RING_MODEL.postHeight, z], 0.075, mats.steel);
    box(parent, 0.26, 0.09, 0.26, mats.fastener, x, -0.025, z, 0.035);
    box(parent, 0.18, 0.08, 0.18, mats.fastener, x, RING_MODEL.postHeight, z, 0.04);
    for (const y of RING_MODEL.ropeHeights) {
      const inX = -Math.sign(x) * RING_MODEL.padInset,
        inZ = -Math.sign(z) * RING_MODEL.padInset;
      tube(parent, [x, y, z], [x + inX, y, z + inZ], 0.045, mats.fastener);
      const pad = box(
        parent,
        0.26,
        0.22,
        0.18,
        corner.colour === 'red' ? mats.padRed : mats.padBlue,
        x + inX,
        y,
        z + inZ,
        0.052
      );
      pad.rotation.y = Math.atan2(inX, inZ);
      const trim = box(
        parent,
        0.27,
        RING_MODEL.padTrimHeight,
        0.19,
        mats.padTrim,
        x + inX,
        y + RING_MODEL.padTrimOffset,
        z + inZ,
        0.015
      );
      trim.rotation.y = pad.rotation.y;
    }
  }
  scene.add(new THREE.HemisphereLight(0xe8f3ff, 0x737989, 2.0));
  const key = new THREE.DirectionalLight(0xfff1d6, 2.7);
  key.position.set(-2, 8, 4);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.left = -5;
  key.shadow.camera.right = 5;
  key.shadow.camera.top = 5;
  key.shadow.camera.bottom = -5;
  key.shadow.normalBias = 0.015;
  scene.add(key);
  const fill = new THREE.DirectionalLight(0xbcd4ff, 1.1);
  fill.position.set(4, 4, -2);
  scene.add(fill);
  return { scene, layers };
}
async function renderRing() {
  const { scene, layers } = buildRingScene();
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(RING_VIEW.width * 2, RING_VIEW.height * 2, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const camera = new THREE.PerspectiveCamera(cameraFov, RING_VIEW.width / RING_VIEW.height, 0.1, 40);
  camera.position.set(
    0,
    cameraTargetY + cameraDistance * Math.sin(cameraElevation),
    cameraDistance * Math.cos(cameraElevation)
  );
  camera.lookAt(0, cameraTargetY, 0);
  const out: Record<string, string> = {};
  for (const name of ['base', 'front', 'posts'] as const) {
    for (const [layer, group] of Object.entries(layers)) group.visible = layer === name;
    renderer.setClearColor(0x111925, name === 'base' ? 1 : 0);
    renderer.render(scene, camera);
    out[name] = renderer.domElement.toDataURL('image/png');
  }
  renderer.dispose();
  renderer.forceContextLoss();
  return out;
}
Object.assign(window, { renderRing });
