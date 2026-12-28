// Per-frame bounds from the posed skeleton are cheap on phones, unlike re-skinning
// every mesh on the CPU. A conservative skin margin surrounds the bone envelope.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { frameCamera, placeCamera, unionBounds, IDLE_BOUNDS, type Bounds, type CameraFrame } from './moveFrames';
import { updateShadow } from './matchRing';
import type { Fighter } from './presentation';

export function skeletonBones(root: any): any[] {
  const bones: any[] = [];
  root.traverse((obj: any) => {
    if (obj.isBone) bones.push(obj);
  });
  return bones;
}

export function fighterBounds(root: any, bones: any[], point: any): Bounds {
  root.updateMatrixWorld(true);
  const box: Bounds = {
    minX: Infinity,
    maxX: -Infinity,
    minY: Infinity,
    maxY: -Infinity,
    minZ: Infinity,
    maxZ: -Infinity,
  };
  for (const bone of bones.length ? bones : [root]) {
    bone.getWorldPosition(point);
    box.minX = Math.min(box.minX, point.x);
    box.maxX = Math.max(box.maxX, point.x);
    box.minY = Math.min(box.minY, point.y);
    box.maxY = Math.max(box.maxY, point.y);
    box.minZ = Math.min(box.minZ, point.z);
    box.maxZ = Math.max(box.maxZ, point.z);
  }
  const margin = 0.18;
  return {
    minX: box.minX - margin,
    maxX: box.maxX + margin,
    minY: box.minY - margin,
    maxY: box.maxY + margin,
    minZ: box.minZ - margin,
    maxZ: box.maxZ + margin,
  };
}

interface LiveFrame {
  camera: any;
  men: Fighter[];
  point: any;
  shadows: any[];
  extra?: Bounds | null;
  frameBox?: Bounds | null;
  idle: boolean;
  previous?: CameraFrame;
  dt: number;
}

export function fitLiveCamera({
  camera,
  men,
  point,
  shadows,
  extra,
  frameBox,
  idle,
  previous,
  dt,
}: LiveFrame): CameraFrame {
  let box: Bounds | null = idle && !men.some((man) => man.outside) ? IDLE_BOUNDS : null;
  men.forEach((man, i) => {
    const bounds = fighterBounds(man.root, man.bones, point);
    box = box ? unionBounds(box, bounds) : bounds;
    updateShadow(shadows[i], bounds, man.outside);
  });
  if (extra) box = box ? unionBounds(box, extra) : extra;
  const current = box ?? frameBox ?? IDLE_BOUNDS;
  const goal = frameCamera(current, camera.aspect);
  // Follow the actual men. Smooth the rail and zoom in, but always zoom out immediately
  // when the measured pose would otherwise be clipped.
  let next = goal;
  if (previous && dt > 0) {
    const k = 1 - Math.exp(-dt / 0.14);
    const centre = { x: previous.x + (goal.x - previous.x) * k, y: previous.y + (goal.y - previous.y) * k };
    const required = frameCamera(current, camera.aspect, centre);
    next = {
      ...required,
      distance: Math.max(required.distance, previous.distance + (goal.distance - previous.distance) * k),
    };
  }
  placeCamera(camera, next);
  return next;
}
