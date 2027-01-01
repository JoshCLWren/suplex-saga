import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { REFEREE_ASSET, REF } from '../../src/data/refereeAsset';
import { refereeAtlasPoses } from './refereeMotionPoses';
import { Poser } from '../../src/scenes/three/poser';
import { light } from '../../src/scenes/three/style';
import { Skeleton } from '../../src/scenes/three/fromFile/skeleton';
import { COUNT_FRAMES, refereeCountBake } from './refereeCountBake';

export async function refereeSheet(preserveExisting = false): Promise<{ image: string; model: string }> {
  const { cell, rows, columns, feet, model } = REFEREE_ASSET;
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(cell * 2, cell * 2, false);
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  light(THREE, scene);
  const draco = new DRACOLoader().setDecoderPath('/assets/3d/draco/').setDecoderConfig({ type: 'js' });
  const root = (await new GLTFLoader().setDRACOLoader(draco).loadAsync('/' + model)).scene;
  draco.dispose();
  root.traverse((object) => {
    object.frustumCulled = false;
  });
  const rig = new Skeleton(THREE, root);
  const holder = rig.holder as unknown as THREE.Group;
  scene.add(holder);
  const poser = new Poser(THREE, root, holder);
  const pxPerMetre = REFEREE_ASSET.pixelsPerMetre;
  const half = cell / 2 / pxPerMetre;
  const camera = new THREE.OrthographicCamera(
    -half,
    half,
    (cell * feet) / pxPerMetre,
    (-cell * (1 - feet)) / pxPerMetre,
    0.1,
    20
  );
  camera.position.set(0, 0, 6);
  const sheet = document.createElement('canvas');
  sheet.width = columns * cell;
  sheet.height = rows * cell;
  const ctx = sheet.getContext('2d');
  if (!ctx) throw Error('Could not create referee sheet canvas');
  ctx.imageSmoothingQuality = 'high';
  if (preserveExisting) {
    const approved = new Image();
    approved.src = '/' + REFEREE_ASSET.sheet;
    await approved.decode();
    if (approved.naturalWidth !== sheet.width || approved.naturalHeight !== sheet.height)
      throw Error('Count-only bake requires an existing full motion atlas');
    ctx.drawImage(approved, 0, 0);
  }
  // Preserve unchanged static gesture rendering; ground every newly
  // articulated gait/count sample on the actual skin, not a nominal centre.
  const poses = refereeAtlasPoses();
  for (const [frame, pose] of poses) {
    if (preserveExisting || COUNT_FRAMES.includes(frame)) continue;
    poser.apply(pose);
    if (frame >= 8 || frame === REF.CROUCH) {
      let low = Infinity;
      const vertex = new THREE.Vector3();
      root.traverse((object) => {
        if (!(object instanceof THREE.SkinnedMesh)) return;
        for (let j = 0; j < object.geometry.getAttribute('position').count; j++)
          low = Math.min(low, object.getVertexPosition(j, vertex).applyMatrix4(object.matrixWorld).y);
      });
      holder.position.y -= low;
      holder.updateMatrixWorld(true);
    }
    renderer.render(scene, camera);
    ctx.drawImage(renderer.domElement, (frame % columns) * cell, Math.floor(frame / columns) * cell, cell, cell);
  }
  const count = refereeCountBake(root, rig, poser, poses);
  for (const frame of COUNT_FRAMES) {
    console.log('count pose', JSON.stringify(count(frame)));
    ctx.clearRect((frame % columns) * cell, Math.floor(frame / columns) * cell, cell, cell);
    renderer.render(scene, camera);
    ctx.drawImage(renderer.domElement, (frame % columns) * cell, Math.floor(frame / columns) * cell, cell, cell);
  }
  renderer.dispose();
  renderer.forceContextLoss();
  return { image: sheet.toDataURL('image/png'), model };
}

Object.assign(window, { refereeSheet });
