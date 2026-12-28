// How the fixed side camera frames the ring: idle and per-move 3D bounds, so both men stay in view.
/* eslint-disable @typescript-eslint/no-explicit-any */

export interface Bounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

export interface CameraFrame {
  x: number;
  y: number;
  distance: number;
}

export const HOME_X = 0.37;
export const IDLE_BOUNDS: Bounds = { minX: -0.75, maxX: 0.75, minY: 0, maxY: 1.85, minZ: -0.45, maxZ: 0.45 };

// Measured from the exported clips (painted meshes, A and B together) over each move.
export const MOVE_BOUNDS: Record<string, Bounds> = {
  anvil_press_slam: { minX: -1.67, maxX: 0.62, minY: -0.25, maxY: 2.41, minZ: -2.11, maxZ: 0.8 },
  belly_to_belly: { minX: -3.09, maxX: 1.43, minY: -0.21, maxY: 2.43, minZ: -0.87, maxZ: 1.25 },
  big_boot: { minX: -1.67, maxX: 1.28, minY: -0.03, maxY: 1.84, minZ: -0.76, maxZ: 0.76 },
  blaze_chop: { minX: -0.7, maxX: 1.21, minY: 0, maxY: 1.84, minZ: -0.75, maxZ: 0.75 },
  body_slam: { minX: -1.15, maxX: 0.84, minY: -0.05, maxY: 2.55, minZ: -0.43, maxZ: 1.54 },
  camel_clutch: { minX: -1.63, maxX: 0.67, minY: -0.29, maxY: 1.77, minZ: -0.81, maxZ: 0.83 },
  elbow_smash: { minX: -0.72, maxX: 1.18, minY: 0, maxY: 1.83, minZ: -0.41, maxZ: 0.43 },
  european_uppercut: { minX: -1.2, maxX: 1.09, minY: -0.02, maxY: 1.85, minZ: -0.34, maxZ: 0.34 },
  exploder_suplex: { minX: -2.72, maxX: 1.47, minY: -0.4, maxY: 2.92, minZ: -0.74, maxZ: 1.37 },
  german_suplex: { minX: -1.8, maxX: 1.19, minY: -0.46, maxY: 2.12, minZ: -0.9, maxZ: 1.37 },
  haymaker: { minX: -0.9, maxX: 1.41, minY: 0, maxY: 1.83, minZ: -0.36, maxZ: 0.56 },
  iron_forearm: { minX: -1.87, maxX: 0.67, minY: -0.01, maxY: 1.85, minZ: -0.54, maxZ: 0.7 },
  kneeling_side_slam: { minX: -1.2, maxX: 0.91, minY: -0.04, maxY: 2.63, minZ: -0.37, maxZ: 1.53 },
  knife_edge_chop: { minX: -0.7, maxX: 1.26, minY: 0, maxY: 1.84, minZ: -0.73, maxZ: 0.73 },
  leg_drop: { minX: -1.18, maxX: 1.22, minY: -0.27, maxY: 2.26, minZ: -1.68, maxZ: 0.3 },
  quick_jabs: { minX: -0.7, maxX: 1.2, minY: 0, maxY: 1.83, minZ: -0.3, maxZ: 0.3 },
  running_lariat: { minX: -3.85, maxX: 0.45, minY: -0.19, maxY: 1.84, minZ: -2.67, maxZ: 0.73 },
  sidewalk_slam: { minX: -1.01, maxX: 1.25, minY: -0.09, maxY: 2, minZ: -0.63, maxZ: 1.43 },
  snap_suplex: { minX: -3.29, maxX: 1.17, minY: -0.17, maxY: 2.94, minZ: -1.08, maxZ: 0.64 },
  stomp: { minX: -0.65, maxX: 1.22, minY: -0.05, maxY: 1.92, minZ: -1.35, maxZ: 0.35 },
  titan_pile_slam: { minX: -1.98, maxX: 0.88, minY: -0.37, maxY: 2.45, minZ: -0.96, maxZ: 1.08 },
  top_rope_splash: { minX: -0.34, maxX: 4.38, minY: -0.45, maxY: 3.17, minZ: -0.95, maxZ: 1.32 },
  vertical_suplex: { minX: -3.3, maxX: 1.09, minY: -0.02, maxY: 3, minZ: -1.02, maxZ: 0.58 },
};

// Clips built from the corner pose in sheet space (origin at the turnbuckle) need shifting to centre stage.
export const MOVE_SHIFT_X: Record<string, number> = { top_rope_splash: -2.05 };
// A missed splash leaves the target standing at home, so the diving man is centred on the ring instead.
export const MOVE_MISS_SHIFT_X: Record<string, number> = { top_rope_splash: -1.6 };

/** Shift, mirror and union a move's box with the idle box so a missed blow still shows both men. */
export function moveFrameBox(moveId: string, attackerIsPlayer: boolean, lands: boolean): Bounds | null {
  const source = MOVE_BOUNDS[moveId];
  if (!source) return null;
  const shift = (lands ? MOVE_SHIFT_X : MOVE_MISS_SHIFT_X)[moveId] ?? 0;
  let box: Bounds = {
    ...source,
    minX: source.minX + shift,
    maxX: source.maxX + shift,
  };
  if (!attackerIsPlayer) {
    box = {
      minX: -box.maxX,
      maxX: -box.minX,
      minY: box.minY,
      maxY: box.maxY,
      minZ: -box.maxZ,
      maxZ: -box.minZ,
    };
  }
  return lands ? box : unionBounds(box, IDLE_BOUNDS);
}

export function unionBounds(a: Bounds, b: Bounds): Bounds {
  return {
    minX: Math.min(a.minX, b.minX),
    maxX: Math.max(a.maxX, b.maxX),
    minY: Math.min(a.minY, b.minY),
    maxY: Math.max(a.maxY, b.maxY),
    minZ: Math.min(a.minZ, b.minZ),
    maxZ: Math.max(a.maxZ, b.maxZ),
  };
}

export const CAMERA_FOV = 32;
const PITCH = (8 * Math.PI) / 180;
const PAD_X = 0.88;
const PAD_Y = 0.84;
const MIN_DISTANCE = 2.5;

/** Finds the closest camera distance and centre that keeps every corner of the box on screen. */
export function frameCamera(box: Bounds, aspect: number, centre?: Pick<CameraFrame, 'x' | 'y'>): CameraFrame {
  const cx = centre?.x ?? (box.minX + box.maxX) / 2;
  const cy = centre?.y ?? (box.minY + box.maxY) / 2;
  const halfH = Math.tan((CAMERA_FOV * Math.PI) / 360);
  const sin = Math.sin(PITCH);
  const cos = Math.cos(PITCH);
  let distance = MIN_DISTANCE;
  for (const x of [box.minX, box.maxX]) {
    for (const y of [box.minY, box.maxY]) {
      for (const z of [box.minZ, box.maxZ]) {
        const qx = x - cx;
        const qy = y - cy;
        const qz = z;
        // camera-space coordinates relative to the target, at distance zero
        const depth0 = -qy * sin - qz * cos;
        const ycam = qy * cos - qz * sin;
        const xNeed = Math.abs(qx) / (PAD_X * halfH * aspect) - depth0;
        const yNeed = Math.abs(ycam) / (PAD_Y * halfH) - depth0;
        distance = Math.max(distance, xNeed, yNeed);
      }
    }
  }
  return { x: cx, y: cy, distance };
}

/** Places the camera on the fixed side rail, aimed at the box centre. */
export function placeCamera(camera: any, frame: CameraFrame): void {
  const sin = Math.sin(PITCH);
  const cos = Math.cos(PITCH);
  camera.position.set(frame.x, frame.y + sin * frame.distance, cos * frame.distance);
  camera.lookAt(frame.x, frame.y, 0);
}
