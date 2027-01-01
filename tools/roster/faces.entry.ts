// Portraits for the picker: every man stood naturally, arms at his sides, on sheets 8 across and 6 down.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { PACKED_POOL } from '../../src/data/openPool';
import { sourceQualityModel } from '../../src/data/sourceQualityModels';
import { loadMen } from '../../src/scenes/three/models';
import { Poser } from '../../src/scenes/three/poser';
import { poseFor } from '../../src/scenes/three/poses';
import { light } from '../../src/scenes/three/style';
import { POSE, DOLL_FRAME_W, DOLL_FRAME_H, dollFrameOrigin } from '../../src/systems/paperDoll';
import { renderGymSheet } from '../../src/scenes/three/modelSheet';
import { MATCH_IDLE_FRAMES } from '../../src/scenes/three/matchIdlePose';

const [W, H, COLS, ROWS] = [180, 300, 8, 6];
const PX_PER_METRE = 148;

async function sheet(n: number): Promise<string> {
  const models = await loadMen();
  const { THREE, clone } = models.api as any;
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(W * 2, H * 2, false);
  const camera = new THREE.OrthographicCamera(
    -W / 2 / PX_PER_METRE,
    W / 2 / PX_PER_METRE,
    (H - 10) / PX_PER_METRE,
    -10 / PX_PER_METRE,
    0.1,
    20
  );
  camera.position.set(0, 0, 6);
  const out = document.createElement('canvas');
  out.width = W * COLS;
  out.height = H * ROWS;
  const ctx = out.getContext('2d')!;
  ctx.imageSmoothingQuality = 'high';
  for (const [id, , cell] of PACKED_POOL) {
    if (Math.floor(cell / (COLS * ROWS)) !== n) continue;
    const scene = new THREE.Scene();
    light(THREE, scene);
    const holder = new THREE.Group();
    scene.add(holder);
    const root = clone(await models.model(id));
    root.traverse((o: any) => (o.frustumCulled = false));
    new Poser(THREE, root, holder).apply({ ...poseFor(POSE.STAND), yaw: 76 });
    renderer.render(scene, camera);
    const at = cell % (COLS * ROWS);
    ctx.drawImage(renderer.domElement, (at % COLS) * W, Math.floor(at / COLS) * H, W, H);
  }
  renderer.dispose();
  renderer.forceContextLoss();
  return out.toDataURL('image/webp', 0.86);
}

(window as any).faceSheet = sheet;

// A selected full-source model gets an individual double-resolution portrait, not a larger face sheet.
async function sourcePortrait(id: string): Promise<string> {
  if (!sourceQualityModel(id)) throw new Error('Not a source-quality model: ' + id);
  const models = await loadMen();
  const { THREE, clone } = models.api;
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(W * 2, H * 2, false);
  const camera = new THREE.OrthographicCamera(
    -W / 2 / PX_PER_METRE,
    W / 2 / PX_PER_METRE,
    (H - 10) / PX_PER_METRE,
    -10 / PX_PER_METRE,
    0.1,
    20
  );
  camera.position.set(0, 0, 6);
  const scene = new THREE.Scene();
  light(THREE, scene);
  const holder = new THREE.Group();
  scene.add(holder);
  const root = clone(await models.model(id));
  root.traverse((o: any) => (o.frustumCulled = false));
  new Poser(THREE, root, holder).apply({ ...poseFor(POSE.STAND), yaw: 76 });
  renderer.render(scene, camera);
  const url = renderer.domElement.toDataURL('image/webp', 0.92);
  renderer.dispose();
  renderer.forceContextLoss();
  return url;
}
(window as any).sourcePortrait = sourcePortrait;

(window as any).sourceGymSheet = renderGymSheet;

// The rise-only authoring patch uses the exact runtime sheet layout, not a second hand-kept cell coordinate.
const gymCellBounds = (frame: number) => [...dollFrameOrigin(frame), DOLL_FRAME_W, DOLL_FRAME_H];
Object.assign(window, {
  sourceGymRiseBounds: () => gymCellBounds(POSE.SIT),
  sourceGymIdleBounds: () => MATCH_IDLE_FRAMES.flatMap(gymCellBounds),
});
