import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { REFEREE_ASSET, REF } from '../../src/data/refereeAsset';
import { REFEREE_POSES } from '../../src/scenes/three/refereePoses';
import { Poser } from '../../src/scenes/three/poser';
import { light } from '../../src/scenes/three/style';

export async function refereeSheet(): Promise<{ image: string; model: string }> {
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
  const holder = new THREE.Group();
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
  for (const frame of Object.values(REF)) {
    poser.apply(REFEREE_POSES[frame]);
    if (frame === REF.HAND_UP || frame === REF.SLAP)
      console.log(
        'count pose',
        frame,
        Object.fromEntries(['hand_r', 'hand_l', 'calf_r', 'foot_r', 'foot_l'].map((name) => [name, poser.at(name).y]))
      );
    renderer.render(scene, camera);
    ctx.drawImage(renderer.domElement, (frame % columns) * cell, Math.floor(frame / columns) * cell, cell, cell);
  }
  renderer.dispose();
  renderer.forceContextLoss();
  return { image: sheet.toDataURL('image/png'), model };
}

Object.assign(window, { refereeSheet });
