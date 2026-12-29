import type { BodyPose } from '../data/moves/format';
import type { BodyBuild } from '../types';
import { dollImage, POSE, runFrame, walkFrame, isStanding } from './paperDoll';
import { BATTLE_HANDS, handSpot } from './weaponHands';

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

const DOWN_HAND = [500, 420] as const;

/**
 * The near fist in each frame a man is seen in on the map, in painted pixels. Measured from the body sheets:
 * repaint a body and these move with it. `carry` is standing, hurt, taunting, winding up and swinging.
 */
const MAP_HANDS: Record<BodyBuild, Record<'carry' | 'walk' | 'run', ReadonlyArray<readonly [number, number]>>> = {
  lean: {
    carry: [
      [356, 336],
      [204, 400],
      [266, 144],
      [228, 260],
      [500, 326],
    ],
    walk: [
      [250, 470],
      [284, 460],
      [434, 436],
      [296, 460],
    ],
    run: [
      [220, 420],
      [242, 410],
      [484, 340],
      [232, 416],
    ],
  },
  average: {
    carry: [
      [360, 376],
      [134, 282],
      [256, 128],
      [228, 262],
      [494, 312],
    ],
    walk: [
      [254, 466],
      [306, 444],
      [436, 432],
      [298, 452],
    ],
    run: [
      [244, 428],
      [248, 402],
      [490, 348],
      [242, 428],
    ],
  },
  heavyweight: {
    carry: [
      [360, 374],
      [134, 314],
      [256, 128],
      [228, 264],
      [514, 294],
    ],
    walk: [
      [248, 464],
      [278, 450],
      [434, 434],
      [292, 448],
    ],
    run: [
      [216, 420],
      [236, 408],
      [484, 336],
      [226, 416],
    ],
  },
  giant: {
    carry: [
      [356, 262],
      [188, 312],
      [256, 104],
      [212, 236],
      [514, 306],
    ],
    walk: [
      [244, 460],
      [272, 446],
      [438, 410],
      [280, 440],
    ],
    run: [
      [220, 420],
      [224, 388],
      [494, 332],
      [216, 408],
    ],
  },
};
const CARRY_FRAMES: readonly number[] = [POSE.IDLE, POSE.HURT, POSE.TAUNT, POSE.WIND_UP, POSE.SWING];

export function mapHand(build: BodyBuild, frame: number): readonly [number, number] | undefined {
  const hands = MAP_HANDS[build];
  if (isStanding(frame)) return hands.carry[0];
  for (let n = 0; n < 4; n++) {
    if (frame === walkFrame(n)) return hands.walk[n];
    if (frame === runFrame(n)) return hands.run[n];
  }
  return hands.carry[CARRY_FRAMES.indexOf(frame)];
}

/** Where a held weapon goes, in body heights from the opponent's spot, with its angle on screen. */
export function heldWeapon(
  b: BodyPose,
  w: number,
  side: 1 | -1,
  build: BodyBuild = 'average',
  hand?: { across: number; up: number }
): { x: number; y: number; angle: number; flip: boolean } {
  const { across, up } = hand ?? handSpot(build, BATTLE_HANDS[build][b.p] ?? DOWN_HAND);
  const s = b.f * side;
  const vx = across * s;
  const vy = up - 0.5;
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
  stage: { x: number; y: number; unit: number },
  build?: BodyBuild
): void {
  const art = dollImage(WEAPON_ART[0]);
  if (!art) return;
  const at = heldWeapon(b, w, side, build);
  const s = weaponScale(name, stage.unit);
  ctx.save();
  ctx.translate(stage.x + at.x * stage.unit, stage.y - at.y * stage.unit);
  ctx.rotate((at.angle * Math.PI) / 180);
  ctx.scale(at.flip ? -s : s, s);
  ctx.drawImage(
    art,
    weaponLook(name).cell * WEAPON_CELL,
    0,
    WEAPON_CELL,
    WEAPON_CELL,
    -WEAPON_GRIP.x,
    -WEAPON_GRIP.y,
    WEAPON_CELL,
    WEAPON_CELL
  );
  ctx.restore();
}
