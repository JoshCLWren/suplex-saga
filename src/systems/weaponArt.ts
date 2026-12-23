import { POSE_NAMES, type BodyPose } from '../data/moves/format';
import { dollImage } from './paperDoll';

/** Painted weapons, one 384px cell each, lying flat with the grip at the left end. */
export const WEAPON_ART = ['doll_weapons', 'assets/sprites/doll/weapons.webp'] as const;
export const WEAPON_CELL = 384;
/** Where the hand holds it, in cell pixels. */
export const WEAPON_GRIP = { x: 46, y: 192 } as const;
const PAINTED_LENGTH = 352;

const KINDS: ReadonlyArray<readonly [match: RegExp, cell: number, length: number]> = [
  [/lid/, 7, 0.4],
  [/chair/, 0, 0.56],
  [/kendo|cane|bamboo/, 1, 0.72],
  [/bat|barbed/, 2, 0.58],
  [/can/, 3, 0.46],
  [/pipe/, 4, 0.56],
  [/sledge|hammer/, 5, 0.64],
  [/2x4|plank|wood/, 6, 0.68],
];

/** Which painting to use, and its length in body heights. */
export function weaponLook(name: string): { cell: number; length: number } {
  const n = name.toLowerCase();
  const [, cell, length] = KINDS.find(([m]) => m.test(n)) ?? KINDS[4];
  return { cell, length };
}

/** Hands in each pose, in painted pixels (768 per cell, feet at 720). */
const HANDS: Partial<Record<(typeof POSE_NAMES)[number], readonly [number, number]>> = {
  stand: [580, 345],
  step1: [545, 440],
  step2: [608, 315],
  armsup: [330, 90],
  windup: [230, 265],
  swing: [520, 312],
  grip: [500, 400],
  reach: [560, 400],
};
const DOWN_HAND = [500, 420] as const;

/** Where a held weapon goes, in body heights from the opponent's spot, with its angle on screen. */
export function heldWeapon(b: BodyPose, w: number, side: 1 | -1): { x: number; y: number; angle: number; flip: boolean } {
  const [hx, hy] = HANDS[b.p] ?? DOWN_HAND;
  const s = b.f * side;
  const vx = (((hx - 384) * 0.3) / 184) * s;
  const vy = ((720 - hy) * 0.3) / 184 - 0.5;
  const rad = (b.r * Math.PI) / 180;
  return {
    x: b.x + vx * Math.cos(rad) + vy * Math.sin(rad),
    y: b.y + 0.5 - vx * Math.sin(rad) + vy * Math.cos(rad),
    angle: b.r + w * s,
    flip: s < 0,
  };
}

/** How he carries it between moves: a stick stands up out of his fist, anything bulky hangs from it. */
export function carryAngle(name: string): number {
  const hangs = [0, 3, 7].includes(weaponLook(name).cell); // chair, can, lid
  return hangs ? 70 : -72;
}

export function weaponScale(name: string, unit: number): number {
  return (weaponLook(name).length * unit) / PAINTED_LENGTH;
}

export function drawHeldWeapon(
  ctx: CanvasRenderingContext2D,
  name: string,
  b: BodyPose,
  w: number,
  side: 1 | -1,
  stage: { x: number; y: number; unit: number }
): void {
  const art = dollImage(WEAPON_ART[0]);
  if (!art) return;
  const at = heldWeapon(b, w, side);
  const s = weaponScale(name, stage.unit);
  ctx.save();
  ctx.translate(stage.x + at.x * stage.unit, stage.y - at.y * stage.unit);
  ctx.rotate((at.angle * Math.PI) / 180);
  ctx.scale(at.flip ? -s : s, s);
  ctx.drawImage(art, weaponLook(name).cell * WEAPON_CELL, 0, WEAPON_CELL, WEAPON_CELL, -WEAPON_GRIP.x, -WEAPON_GRIP.y, WEAPON_CELL, WEAPON_CELL);
  ctx.restore();
}
