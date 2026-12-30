// A real 3D wrestling ring, built with Three.js geometry and rendered to two
// canvases Phaser can layer: the back of the ring (mat, apron, far posts and
// ropes) behind the wrestlers, and the near posts and ropes in front of them,
// so depth reads correctly and the near ropes can fade while a move plays.
//
// Proportions follow a real 20ft ring scaled to the men (1.85m): 6.1m between
// the ropes, a raised platform about 1m high, apron past the ropes, posts
// outside the corners, and three taut ropes with the top rope at chest height.
import { loadThree } from './threeLoader';

/* eslint-disable @typescript-eslint/no-explicit-any */

export const RING_TEXTURE_W = 2048;
export const RING_TEXTURE_H = 1024;

/** Ring dimensions in metres. The mat top is y = 0, where the men stand. */
export const RING_SPEC = {
  ropeHalf: 3.05,
  platformHalf: 3.68,
  platformHeight: 1.0,
  postAt: 3.38,
  postTop: 1.52,
  ropeHeights: [0.48, 0.88, 1.28] as readonly number[],
  ropeRadius: 0.03,
  postRadius: 0.06,
};

export type RingLayer = 'back' | 'front';

const ROPE_COLOURS = [0x2456a6, 0xf2ead8, 0xb3202c];
const PAD_COLOURS = [0xb3202c, 0x2456a6, 0xb3202c, 0x2456a6];

function material(THREE: any, colour: number, roughness: number, metalness = 0): any {
  return new THREE.MeshStandardMaterial({ color: colour, roughness, metalness });
}

/** Subtle woven-canvas noise for the mat, generated so no painted art is needed. */
function matTexture(THREE: any): any {
  const size = 256;
  const data = new Uint8Array(size * size * 4);
  let seed = 1234567;
  const rand = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const weave = ((x + y) % 2 === 0 ? 6 : -6) + (rand() - 0.5) * 14;
      const i = (y * size + x) * 4;
      data[i] = 150 + weave;
      data[i + 1] = 158 + weave;
      data[i + 2] = 170 + weave;
      data[i + 3] = 255;
    }
  }
  const texture = new THREE.DataTexture(data, size, size);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(10, 10);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

function box(
  THREE: any,
  group: any,
  size: [number, number, number],
  at: [number, number, number],
  mat: any,
  name: string
): any {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), mat);
  mesh.position.set(...at);
  mesh.name = name;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

/** A taut rope between two points, as a cylinder. */
function rope(THREE: any, group: any, from: any, to: any, colour: number, name: string): void {
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(RING_SPEC.ropeRadius, RING_SPEC.ropeRadius, from.distanceTo(to), 12),
    material(THREE, colour, 0.55)
  );
  mesh.position.copy(from).add(to).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
  mesh.name = name;
  mesh.castShadow = true;
  group.add(mesh);
}

function cornerPost(THREE: any, group: any, sx: number, sz: number, padColour: number): void {
  const { postAt, postTop, postRadius, ropeHalf, ropeHeights } = RING_SPEC;
  const steel = material(THREE, 0x3d434e, 0.35, 0.85);
  const post = new THREE.Mesh(new THREE.CylinderGeometry(postRadius, postRadius, postTop + 0.55, 16), steel);
  post.position.set(sx * postAt, (postTop - 0.55) / 2, sz * postAt);
  post.name = 'post';
  post.castShadow = true;
  group.add(post);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(postRadius * 1.25, 16, 12), steel);
  cap.position.set(sx * postAt, postTop, sz * postAt);
  cap.name = 'post-cap';
  group.add(cap);
  for (const y of ropeHeights) {
    rope(
      THREE,
      group,
      new THREE.Vector3(sx * postAt, y, sz * postAt),
      new THREE.Vector3(sx * ropeHalf, y, sz * ropeHalf),
      0x555b66,
      'turnbuckle-link'
    );
  }
  const padAt: [number, number, number] = [sx * (ropeHalf + 0.1), 0.88, sz * (ropeHalf + 0.1)];
  const pad = box(THREE, group, [0.4, 1.18, 0.16], padAt, material(THREE, padColour, 0.85), 'turnbuckle-pad');
  pad.lookAt(0, 0.88, 0);
  const trimAt: [number, number, number] = [padAt[0], 1.42, padAt[2]];
  const trim = box(THREE, group, [0.44, 0.1, 0.18], trimAt, material(THREE, 0xf2ead8, 0.8), 'turnbuckle-pad-trim');
  trim.lookAt(0, 1.42, 0);
}

/**
 * Builds one layer of the ring. `back` is everything behind the men; `front`
 * is only the near posts, pads and ropes, so Phaser can draw it over them.
 */
export function buildRing(THREE: any, layer: RingLayer): any {
  const { ropeHalf, platformHalf, platformHeight, ropeHeights } = RING_SPEC;
  const ring = new THREE.Group();
  ring.name = `ring-${layer}`;
  const near = layer === 'front';

  if (!near) {
    const wide = platformHalf * 2;
    box(
      THREE,
      ring,
      [wide, platformHeight, wide],
      [0, -platformHeight / 2 - 0.14, 0],
      material(THREE, 0x141c33, 0.9),
      'platform'
    );
    box(THREE, ring, [wide + 0.06, 0.16, wide + 0.06], [0, -0.1, 0], material(THREE, 0x1d2a4d, 0.85), 'apron');
    box(THREE, ring, [wide + 0.1, 0.045, wide + 0.1], [0, -0.2, 0], material(THREE, 0xc9a227, 0.5, 0.4), 'apron-trim');
    const mat = new THREE.Mesh(
      new THREE.BoxGeometry(RING_SPEC.ropeHalf * 2 + 0.55, 0.09, RING_SPEC.ropeHalf * 2 + 0.55),
      new THREE.MeshStandardMaterial({ map: matTexture(THREE), roughness: 0.95 })
    );
    mat.position.y = -0.045;
    mat.name = 'mat';
    mat.receiveShadow = true;
    ring.add(mat);
    const emblem = new THREE.Mesh(
      new THREE.RingGeometry(0.95, 1.08, 48),
      new THREE.MeshStandardMaterial({ color: 0x8a94a6, roughness: 0.95, transparent: true, opacity: 0.8 })
    );
    emblem.rotation.x = -Math.PI / 2;
    emblem.position.y = 0.006;
    emblem.name = 'mat-emblem';
    emblem.receiveShadow = true;
    ring.add(emblem);
  }

  const corners: [number, number][] = [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ];
  corners.forEach(([sx, sz], i) => {
    if (sz > 0 === near) cornerPost(THREE, ring, sx, sz, PAD_COLOURS[i]);
  });

  ropeHeights.forEach((y, level) => {
    const colour = ROPE_COLOURS[level];
    const sides: [string, any, any][] = [
      ['far', new THREE.Vector3(-ropeHalf, y, -ropeHalf), new THREE.Vector3(ropeHalf, y, -ropeHalf)],
      ['left', new THREE.Vector3(-ropeHalf, y, -ropeHalf), new THREE.Vector3(-ropeHalf, y, ropeHalf)],
      ['right', new THREE.Vector3(ropeHalf, y, -ropeHalf), new THREE.Vector3(ropeHalf, y, ropeHalf)],
      ['near', new THREE.Vector3(-ropeHalf, y, ropeHalf), new THREE.Vector3(ropeHalf, y, ropeHalf)],
    ];
    for (const [side, from, to] of sides) {
      if ((side === 'near') === near) rope(THREE, ring, from, to, colour, `rope-${side}-${level}`);
    }
  });

  const tieMat = material(THREE, 0x22262e, 0.8);
  for (const at of [-1.55, 0, 1.55]) {
    if (near) {
      box(THREE, ring, [0.05, 0.86, 0.03], [at, 0.88, ropeHalf], tieMat, 'rope-tie-near');
    } else {
      box(THREE, ring, [0.05, 0.86, 0.03], [at, 0.88, -ropeHalf], tieMat, 'rope-tie-far');
      box(THREE, ring, [0.03, 0.86, 0.05], [-ropeHalf, 0.88, at], tieMat, 'rope-tie-left');
      box(THREE, ring, [0.03, 0.86, 0.05], [ropeHalf, 0.88, at], tieMat, 'rope-tie-right');
    }
  }
  return ring;
}

/** The camera the ring is rendered from: the game's match camera, raised. */
export function ringCamera(THREE: any): any {
  const camera = new THREE.PerspectiveCamera(26, RING_TEXTURE_W / RING_TEXTURE_H, 0.1, 60);
  camera.position.set(0, 4.7, 11.2);
  camera.lookAt(0, -0.35, 0);
  return camera;
}

function lightRing(THREE: any, scene: any): void {
  scene.add(new THREE.HemisphereLight(0xffffff, 0x3a4055, 1.5));
  const key = new THREE.DirectionalLight(0xfff1dc, 3.4);
  key.position.set(3.5, 8, 5);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.left = -6;
  key.shadow.camera.right = 6;
  key.shadow.camera.top = 6;
  key.shadow.camera.bottom = -6;
  key.shadow.bias = -0.0004;
  scene.add(key);
  const fill = new THREE.DirectionalLight(0xdde6ff, 1.1);
  fill.position.set(-6, 3, 4);
  scene.add(fill);
  const rim = new THREE.DirectionalLight(0xbfd0ff, 1.6);
  rim.position.set(0, 5, -7);
  scene.add(rim);
}

let canvases: { back: HTMLCanvasElement; front: HTMLCanvasElement } | null = null;
let pending: Promise<{ back: HTMLCanvasElement; front: HTMLCanvasElement }> | null = null;

/**
 * Renders the ring once and caches both layers as canvases for Phaser
 * textures. Transparent elsewhere, so the gym behind the ring still shows.
 */
export function createRingTextures(): Promise<{ back: HTMLCanvasElement; front: HTMLCanvasElement }> {
  if (canvases) return Promise.resolve(canvases);
  pending ??= loadThree().then(({ THREE }) => {
    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
    renderer.setSize(RING_TEXTURE_W, RING_TEXTURE_H, false);
    renderer.setClearColor(0x000000, 0);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    const camera = ringCamera(THREE);
    const render = (layer: RingLayer): HTMLCanvasElement => {
      const scene = new THREE.Scene();
      lightRing(THREE, scene);
      scene.add(buildRing(THREE, layer));
      renderer.render(scene, camera);
      const canvas = document.createElement('canvas');
      canvas.width = RING_TEXTURE_W;
      canvas.height = RING_TEXTURE_H;
      canvas.getContext('2d')!.drawImage(renderer.domElement, 0, 0);
      return canvas;
    };
    canvases = { back: render('back'), front: render('front') };
    renderer.dispose();
    return canvases;
  });
  return pending;
}

export function disposeRing(): void {
  canvases = null;
  pending = null;
}
