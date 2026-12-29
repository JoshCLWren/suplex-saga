// Portraits for the picker: every man stood naturally, arms at his sides, on sheets 8 across and 6 down.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { OPEN_POOL } from '../../src/data/openPool';
import { loadModels } from '../../src/scenes/three/models';
import { Poser } from '../../src/scenes/three/poser';
import { poseFor } from '../../src/scenes/three/poses';
import { STYLE } from '../../src/scenes/three/style';
import { POSE } from '../../src/systems/paperDoll';

const [W, H, COLS, ROWS] = [180, 300, 8, 6];
const PX_PER_METRE = 148;

async function sheet(n: number): Promise<string> {
  const models = await loadModels();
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
  for (const [id, , cell] of OPEN_POOL) {
    if (Math.floor(cell / (COLS * ROWS)) !== n) continue;
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(STYLE.ambient, STYLE.background, STYLE.ambientIntensity * 1.8));
    const key = new THREE.DirectionalLight(STYLE.keyLight, STYLE.keyIntensity);
    key.position.set(-3, 6, 5);
    scene.add(key);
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
