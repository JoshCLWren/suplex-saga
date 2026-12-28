// Where things are in each ring painting, as fractions of the picture.
import { DOLL_FRAME_H, DOLL_STANDING_PX } from '../../systems/paperDoll';
import { FOOT_GAP } from '../shadow';
import type { CombatUnit } from './types';

export interface RingBounds {
  matLeft: number;
  matRight: number;
  matTop: number;
  matBottom: number;
  topRopeY: number;
  postX: number;
  postTopY: number;
  man: number;
  apron: [number, number][];
  manager: [number, number];
  side: readonly [backX: number, backY: number, frontX: number, frontY: number];
}

// Where feet may stand on the painted canvas, and the back top rope, for each arena background PNG (2048x1024)
// 'apron' is where partners wait on the left side, front man first. The manager stands at the near end.
// 'man' is how tall a wrestler stands in each painting, so the top rope comes up to his chest
export const ARENA_RING_BOUNDS: Record<string, RingBounds> = {
  arena_indie: {
    matLeft: 0.19,
    matRight: 0.81,
    matTop: 0.76,
    matBottom: 0.93,
    topRopeY: 0.478,
    postX: 0.145,
    postTopY: 0.45,
    man: 0.41,
    apron: [
      [0.055, 0.73],
      [0.112, 0.69],
    ],
    manager: [0.05, 0.735],
    side: [0.15, 0.67, 0, 0.807],
  },
  arena_warehouse: {
    matLeft: 0.19,
    matRight: 0.81,
    matTop: 0.75,
    matBottom: 0.85,
    topRopeY: 0.57,
    postX: 0.237,
    postTopY: 0.555,
    man: 0.36,
    apron: [
      [0.155, 0.765],
      [0.207, 0.722],
    ],
    manager: [0.103, 0.812],
    side: [0.237, 0.716, 0.08, 0.86],
  },
  arena_stadium: {
    matLeft: 0.19,
    matRight: 0.81,
    matTop: 0.73,
    matBottom: 0.86,
    topRopeY: 0.575,
    postX: 0.27,
    postTopY: 0.52,
    man: 0.35,
    apron: [
      [0.178, 0.745],
      [0.214, 0.718],
    ],
    manager: [0.137, 0.785],
    side: [0.176, 0.69, 0.055, 0.88],
  },
};
export /** On the ringside paintings: where the floor is, and where a man still in the ring stands behind the ropes. */
const RINGSIDE_BOUNDS = {
  matLeft: 0.17,
  matRight: 0.83,
  matTop: 0.77,
  matBottom: 0.92,
  mat: 0.478,
  // a tag partner waits in his corner of the ring, which is further off in these paintings
  apron: [
    [0.185, 0.5],
    [0.235, 0.485],
  ] as [number, number][],
};
// Layout works in the original 118px-tall wrestler; WRESTLER_SPRITE_UNIT converts to painted frames
export const OPAQUE_WRESTLER_PX = 118;

// A standing man's head is his visible height plus the painted gap under his soles above the
// point his sprite hangs from: the frame is DOLL_FRAME_H tall, the standing man DOLL_STANDING_PX
// of it, and solesY leaves FOOT_GAP of the frame below his soles.
export const STANDING_HEAD_FACTOR = 1 + (DOLL_FRAME_H / DOLL_STANDING_PX) * FOOT_GAP;

/**
 * In floor view the ringside picture sits lower than the usual fit: a man standing in the ring
 * stands at RINGSIDE_BOUNDS.mat of it, about bgH*manFraction tall, and the top of his head must
 * clear the health bars. The shift is worked out from all active men, whether they are in the
 * ring or out on the floor, so the picture stays put when men leave, enter or are knocked out.
 * Returns the picture's center y.
 */
export function ringsideCenterY(
  centerY: number,
  bgH: number,
  manFraction: number,
  topHudSafeY: number,
  men: readonly CombatUnit[]
): number {
  const activeMen = men.filter((u) => u.activeSlot >= 0);
  if (activeMen.length === 0) return centerY;
  const tallest = activeMen.reduce((m, u) => Math.max(m, u.heightScale ?? 1), 1);
  const headRise = bgH * manFraction * tallest * STANDING_HEAD_FACTOR;
  const minBgTop = topHudSafeY + headRise - bgH * RINGSIDE_BOUNDS.mat;
  const bgTop = centerY - bgH / 2;
  return bgTop < minBgTop ? centerY + (minBgTop - bgTop) : centerY;
}
