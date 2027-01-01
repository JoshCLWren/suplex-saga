import * as THREE from 'three';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { neutralSupport } from '../../data/neutralPoseData';
import { releaseClonedSkins } from './cloneResources';
import { loadMen } from './models';
import { Poser } from './poser';
import type { Pose } from './poses';
import { light } from './style';

/** Same fixed framing as the generated portraits. No per-pose or per-model resizing. */
export const PREVIEW_FRAME_WIDTH = 360;
export const PREVIEW_FRAME_HEIGHT = 600;
export const PREVIEW_IDLE_FRAMES = 16;
export const PREVIEW_FRAME_MS = 200;
const PORTRAIT_PIXELS_PER_METRE = 296;

/** Gentle breathing around the approved portrait stand, not a fight guard or a bounce. */
export function previewIdlePose(frame: number): Pose {
  const phase = (frame / PREVIEW_IDLE_FRAMES) * Math.PI * 2;
  const stand = neutralSupport.stand;
  return {
    ...stand,
    yaw: 76,
    lean: stand.lean + 1.6 * Math.sin(phase),
    nod: (stand.nod ?? 0) + 0.65 * Math.sin(phase),
  };
}

// Selection changes may load progressively, but only one short WebGL paint batch may run.
let paints = Promise.resolve();

export async function renderPreviewIdle(id: string, valid: () => boolean): Promise<HTMLCanvasElement[]> {
  if (!valid()) return [];
  const models = await loadMen();
  if (!valid()) return [];
  const lease = await models.acquire(id);
  try {
    const previous = paints;
    let done: () => void = () => {};
    paints = new Promise<void>((resolve) => (done = resolve));
    await previous;
    try {
      return valid() ? await paintPreview(lease.source, valid) : [];
    } finally {
      done();
    }
  } finally {
    lease.release();
  }
}

async function paintPreview(source: THREE.Object3D, valid: () => boolean): Promise<HTMLCanvasElement[]> {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(PREVIEW_FRAME_WIDTH, PREVIEW_FRAME_HEIGHT, false);
  renderer.setClearColor(0x000000, 0);
  const half = PREVIEW_FRAME_WIDTH / 2 / PORTRAIT_PIXELS_PER_METRE;
  const feetMargin = 20 / PORTRAIT_PIXELS_PER_METRE;
  const camera = new THREE.OrthographicCamera(
    -half,
    half,
    PREVIEW_FRAME_HEIGHT / PORTRAIT_PIXELS_PER_METRE - feetMargin,
    -feetMargin,
    0.1,
    20
  );
  camera.position.set(0, 0, 6);
  const scene = new THREE.Scene();
  light(THREE, scene);
  const holder = new THREE.Group();
  scene.add(holder);
  const root = clone(source);
  root.traverse((node) => (node.frustumCulled = false));
  const frames: HTMLCanvasElement[] = [];
  try {
    const poser = new Poser(THREE, root, holder);
    for (let i = 0; i < PREVIEW_IDLE_FRAMES; i++) {
      if (!valid()) return [];
      poser.apply(previewIdlePose(i));
      renderer.render(scene, camera);
      const frame = document.createElement('canvas');
      frame.width = PREVIEW_FRAME_WIDTH;
      frame.height = PREVIEW_FRAME_HEIGHT;
      const context = frame.getContext('2d');
      if (!context) throw Error('Preview canvas unavailable');
      context.drawImage(renderer.domElement, 0, 0);
      frames.push(frame);
      // Yield between frames so a roster change or closing the selector cancels queued work.
      await new Promise<void>((resolve) => setTimeout(resolve, 0));
    }
    return frames;
  } finally {
    releaseClonedSkins(root);
    renderer.dispose();
    renderer.forceContextLoss();
  }
}
