import { seatHallFans } from './hallFans';
import { buildIndieHall } from './indieHall';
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
import { ROPE_ROUGHNESS, ropeColour, ropeTies, wovenCanvasPixels } from './materials';
import { GYM } from '../../src/data/arenaFile/gym';
import { rgb, type ArenaMaterial } from '../../src/data/arenaFile/arena';

const material = (m: ArenaMaterial) =>
  new THREE.MeshStandardMaterial({
    color: rgb(m.colour),
    roughness: m.roughness,
    metalness: m.metalness,
    ...(m.emissive && { emissive: rgb(m.emissive.colour), emissiveIntensity: m.emissive.intensity }),
  });

/** Woven canvas texture for the mat top, generated from the ported material. */
function canvasMaterial() {
  const { size, repeatX, repeatY, roughness } = GYM.materials.canvas;
  const texture = new THREE.DataTexture(wovenCanvasPixels(size), size, size);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return new THREE.MeshStandardMaterial({ map: texture, roughness });
}
const authored = GYM.materials;
const mats = {
  canvas: canvasMaterial(),
  border: material(authored.border),
  apron: material(authored.apron),
  edge: material(authored.edge),
  goldTrim: material(authored.goldTrim),
  padTrim: material(authored.padTrim),
  steel: material(authored.steel),
  padRed: material(authored.padRed),
  padBlue: material(authored.padBlue),
  ropeTie: material(authored.ropeTie),
  fastener: material(authored.fastener),
  floor: material(authored.floor),
  wall: material(authored.wall),
  panelling: material(authored.panelling),
  strut: material(authored.strut),
  rubber: material(authored.rubber),
  lamp: material(authored.lamp),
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
  // Authored decorative architecture, built with the same actual Three.js box geometry.
  for (const fixture of GYM.backdrop.boxes) {
    const { width, height, depth } = fixture.size;
    const { x, y, z } = fixture.at;
    box(parent, width, height, depth, mats[fixture.material], x, y, z, fixture.rounded);
  }
}
function platform(parent: THREE.Group) {
  const { platformWidth: w, platformDepth: d, platformHeight: h } = RING_MODEL;
  const p = GYM.details.platform;
  box(parent, w, h, d, mats.apron, 0, -h / 2, 0, p.rounded);
  box(parent, w + p.border.extra, p.border.height, d + p.border.extra, mats.border, 0, p.border.y, 0, p.border.rounded);
  box(parent, w + p.gold.extra, p.gold.height, d + p.gold.extra, mats.goldTrim, 0, p.gold.y, 0, p.gold.rounded);
  box(
    parent,
    w - p.canvas.subtract,
    p.canvas.height,
    d - p.canvas.subtract,
    mats.canvas,
    0,
    p.canvas.y,
    0,
    p.canvas.rounded
  );
  box(
    parent,
    w - p.hem.subtract,
    p.hem.height,
    p.hem.depth,
    mats.edge,
    0,
    -h + p.hem.bottomOffset,
    d / 2 + p.hem.outside
  );
  for (const x of p.stitching.positions)
    box(
      parent,
      p.stitching.width,
      h - p.stitching.heightSubtract,
      p.stitching.depth,
      mats.edge,
      x,
      -h / 2,
      d / 2 + p.stitching.outside
    );
}
export function buildRingScene(venue: 'gym' | 'indie-hall' = 'gym') {
  const scene = new THREE.Scene();
  const layers = { base: new THREE.Group(), front: new THREE.Group(), posts: new THREE.Group() } satisfies Record<
    RingLayer,
    THREE.Group
  >;
  scene.add(...Object.values(layers));
  if (venue === 'indie-hall') buildIndieHall(layers.base);
  else gym(layers.base);
  platform(layers.base);
  for (const rope of ringRopes())
    tube(
      layers[rope.layer],
      rope.from,
      rope.to,
      RING_MODEL.ropeRadius,
      new THREE.MeshStandardMaterial({ color: ropeColour(rope.height), roughness: ROPE_ROUGHNESS, metalness: 0 })
    );
  for (const tie of ropeTies()) box(layers[tie.layer], ...tie.size, mats.ropeTie, ...tie.at);
  const post = GYM.details.post;
  for (const corner of ringCorners()) {
    const { x, z } = corner,
      parent = layers[corner.layer];
    tube(parent, [x, -RING_MODEL.platformHeight, z], [x, RING_MODEL.postHeight, z], post.radius, mats.steel);
    box(
      parent,
      post.foot.size.width,
      post.foot.size.height,
      post.foot.size.depth,
      mats.fastener,
      x,
      post.foot.y,
      z,
      post.foot.rounded
    );
    box(
      parent,
      post.cap.size.width,
      post.cap.size.height,
      post.cap.size.depth,
      mats.fastener,
      x,
      RING_MODEL.postHeight,
      z,
      post.cap.rounded
    );
    for (const y of RING_MODEL.ropeHeights) {
      const inX = -Math.sign(x) * RING_MODEL.padInset,
        inZ = -Math.sign(z) * RING_MODEL.padInset;
      tube(parent, [x, y, z], [x + inX, y, z + inZ], post.connectorRadius, mats.fastener);
      const pad = box(
        parent,
        post.pad.size.width,
        post.pad.size.height,
        post.pad.size.depth,
        corner.colour === 'red' ? mats.padRed : mats.padBlue,
        x + inX,
        y,
        z + inZ,
        post.pad.rounded
      );
      pad.rotation.y = Math.atan2(inX, inZ);
      const trim = box(
        parent,
        post.trim.width,
        RING_MODEL.padTrimHeight,
        post.trim.depth,
        mats.padTrim,
        x + inX,
        y + RING_MODEL.padTrimOffset,
        z + inZ,
        post.trim.rounded
      );
      trim.rotation.y = pad.rotation.y;
    }
  }
  const lighting = GYM.lighting;
  scene.add(
    new THREE.HemisphereLight(
      rgb(lighting.hemisphere.sky),
      rgb(lighting.hemisphere.ground),
      lighting.hemisphere.intensity
    )
  );
  const key = new THREE.DirectionalLight(rgb(lighting.key.colour), lighting.key.intensity);
  key.position.set(lighting.key.at.x, lighting.key.at.y, lighting.key.at.z);
  key.castShadow = true;
  const shadow = lighting.key.shadow;
  key.shadow.mapSize.set(shadow.size, shadow.size);
  key.shadow.camera.left = shadow.left;
  key.shadow.camera.right = shadow.right;
  key.shadow.camera.top = shadow.top;
  key.shadow.camera.bottom = shadow.bottom;
  key.shadow.normalBias = shadow.normalBias;
  scene.add(key);
  const fill = new THREE.DirectionalLight(rgb(lighting.fill.colour), lighting.fill.intensity);
  fill.position.set(lighting.fill.at.x, lighting.fill.at.y, lighting.fill.at.z);
  scene.add(fill);
  return { scene, layers };
}
async function renderRing(venue: 'gym' | 'indie-hall' = 'gym', reactions = false) {
  const { scene, layers } = buildRingScene(venue);
  const setFans = venue === 'indie-hall' ? await seatHallFans(layers.base) : undefined;
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(RING_VIEW.width * GYM.camera.renderScale, RING_VIEW.height * GYM.camera.renderScale, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const camera = new THREE.PerspectiveCamera(
    cameraFov,
    RING_VIEW.width / RING_VIEW.height,
    GYM.camera.nearPlane,
    GYM.camera.farPlane
  );
  camera.position.set(
    0,
    cameraTargetY + cameraDistance * Math.sin(cameraElevation),
    cameraDistance * Math.cos(cameraElevation)
  );
  camera.lookAt(0, cameraTargetY, 0);
  const out: Record<string, string> = {};
  for (const name of ['base', 'front', 'posts'] as const) {
    if (venue === 'indie-hall' && name !== 'base') continue;
    for (const [layer, group] of Object.entries(layers)) group.visible = layer === name;
    renderer.setClearColor(rgb(GYM.camera.clearColour), name === 'base' ? 1 : 0);
    renderer.render(scene, camera);
    out[name] = renderer.domElement.toDataURL('image/png');
  }
  if (reactions && setFans) {
    const w = renderer.domElement.width,
      h = renderer.domElement.height;
    const base = document.createElement('canvas');
    base.width = w;
    base.height = h;
    const ctx = base.getContext('2d', { willReadFrequently: true })!;
    ctx.drawImage(renderer.domElement, 0, 0);
    const ref = ctx.getImageData(0, 0, w, h);
    const top = Math.floor(h * 0.34),
      height = Math.ceil(h * 0.49),
      tw = w / 2,
      th = Math.ceil(height / 2);
    const atlas = document.createElement('canvas');
    atlas.width = tw * 4;
    atlas.height = th * 2;
    const ac = atlas.getContext('2d')!;
    for (let i = 0; i < 8; i++) {
      setFans(i);
      renderer.render(scene, camera);
      ctx.drawImage(renderer.domElement, 0, 0);
      const now = ctx.getImageData(0, 0, w, h);
      // The atlas is half-resolution. Build a solid, padded replacement mask
      // before filtering; a moving arm must also replace pixels vacated by
      // its old silhouette, including antialiased edges and cast shadows.
      const changed = new Uint8Array(w * h);
      for (let k = 0; k < changed.length; k++) {
        const q = 4 * k;
        if (
          Math.max(
            Math.abs(ref.data[q] - now.data[q]),
            Math.abs(ref.data[q + 1] - now.data[q + 1]),
            Math.abs(ref.data[q + 2] - now.data[q + 2])
          ) >= 3
        )
          changed[k] = 1;
      }
      const padded = new Uint8Array(w * h),
        radius = 4;
      for (let y = top; y < Math.min(h, top + height); y++)
        for (let x = 0; x < w; x++)
          if (changed[y * w + x]) {
            for (let yy = Math.max(0, y - radius); yy <= Math.min(h - 1, y + radius); yy++)
              padded.fill(1, yy * w + Math.max(0, x - radius), yy * w + Math.min(w, x + radius + 1));
          }
      for (let k = 0; k < padded.length; k++) now.data[4 * k + 3] = padded[k] ? 255 : 0;
      ctx.putImageData(now, 0, 0);
      ac.drawImage(base, 0, top, w, height, (i % 4) * tw, Math.floor(i / 4) * th, tw, th);
    }
    const pixels = ac.getImageData(0, 0, atlas.width, atlas.height);
    for (let k = 3; k < pixels.data.length; k += 4) if (pixels.data[k] > 0) pixels.data[k] = 255;
    ac.putImageData(pixels, 0, 0);
    return { reactions: atlas.toDataURL('image/webp', 0.88) };
  }
  renderer.dispose();
  renderer.forceContextLoss();
  return out;
}
if (typeof window !== 'undefined') Object.assign(window, { renderRing });
