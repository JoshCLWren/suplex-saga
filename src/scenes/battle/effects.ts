// What flashes, flies and speaks over the ring. Changes nothing about the bout.
import Phaser from 'phaser';
import { makeBalloon } from '../../ui/balloon';
import { banter, type BanterEvent } from '../../data/banter';
import { POSE } from '../../systems/paperDoll';
import { gameState } from '../../systems/gameState';
import type { CombatUnit } from './types';
import { wait } from './timing';
import { SPOOKY_TALK_CHANCE } from './tuning';
import type { TimingBout } from './timing';
import type { BattleScene } from '../BattleScene';

/** How long a turnbuckle fountain burns. */
const PYRO_MS = 1400;

/** All this module may touch of the scene. */
export type EffectsBout = Pick<
  BattleScene,
  'add' | 'balloon' | 'cameras' | 'lastTopHudSafeY' | 'match' | 'mistAt' | 'players' | 'rivals' | 'stage'
> &
  TimingBout;

/** A speech balloon over a man's head. Resolves when he has said it. */
export async function say(
  bout: EffectsBout,
  u: { sprite?: Phaser.GameObjects.Sprite; visibleHeight: number },
  words: string,
  ms = 1100
): Promise<void> {
  if (!u.sprite?.active || !u.sprite.visible) return;
  bout.balloon?.destroy();
  const zoom = bout.stage.zoom;
  const cam = bout.cameras.main;
  const { x: sx, y: sy } = u.sprite;
  const frame = Number(u.sprite.frame.name);
  const lying =
    Math.abs(u.sprite.angle) > 45 || frame === POSE.FLAT || frame === POSE.FACE_DOWN || frame === POSE.COVER;
  const headY = sy - u.visibleHeight * (lying ? 0.4 : 1.04);
  const made = makeBalloon(bout.phaserScene, words, zoom, (w, h) => {
    const half = w / 2 / zoom + 4;
    const x = Phaser.Math.Clamp(
      sx,
      cam.worldView.left + half,
      Math.max(cam.worldView.left + half, cam.worldView.right - half)
    );
    const y = Math.max(headY - (h / 2 + 12) / zoom, cam.worldView.top + (bout.lastTopHudSafeY + h / 2) / zoom);
    return { x, y, tail: (sx - x) * zoom };
  }).setDepth(1700);
  bout.balloon = made;
  await wait(bout, ms);
  if (bout.balloon === made) bout.balloon = undefined;
  made.destroy();
}

/** Most moves pass without a word, so the ones that get a line stand out. */
export async function mouthOff(bout: EffectsBout, u: CombatUnit, event: BanterEvent, chance: number): Promise<void> {
  if (Math.random() < chance && !u.ko) await say(bout, u, banter(event));
}

export function flashDamage(bout: EffectsBout, sprite: Phaser.GameObjects.Sprite): void {
  sprite.setTint(0xff8a8a);
  bout.time.delayedCall(120, () => {
    if (sprite.active) sprite.clearTint();
  });
}

export function spawnImpactBurst(bout: EffectsBout, x: number, y: number, color: number, count: number): void {
  const emitter = bout.add.particles(x, y, 'px_spark', {
    speed: { min: 90, max: 340 },
    scale: { start: 0.6, end: 0 },
    tint: [color, 0xffffff],
    lifespan: 340,
    quantity: count,
    emitting: false,
  });
  emitter.setDepth(1500);
  emitter.explode(count);
  bout.time.delayedCall(400, () => emitter.destroy());
}

export function spawnShockwave(bout: EffectsBout, x: number, y: number, color: number): void {
  const ring = bout.add.ellipse(x, y, 36, 12, color, 0).setStrokeStyle(4, color, 0.95).setDepth(1190);
  bout.tweens.add({
    targets: ring,
    scaleX: 3.6,
    scaleY: 2.8,
    alpha: 0,
    duration: 320,
    ease: 'Quad.easeOut',
    onComplete: () => ring.destroy(),
  });
}

export function showFloatingText(bout: EffectsBout, x: number, y: number, text: string, color: string): void {
  const txt = bout.add
    .text(x, y, text, {
      fontFamily: 'ChakraPetch, sans-serif',
      fontSize: '20px',
      fontStyle: 'bold',
      color,
      stroke: '#090b16',
      strokeThickness: 3,
    })
    .setOrigin(0.5)
    .setScale(1 / bout.stage.zoom)
    .setDepth(1600);
  bout.tweens.add({
    targets: txt,
    y: y - 42 / bout.stage.zoom,
    alpha: 0,
    duration: 850,
    ease: 'Cubic.easeOut',
    onComplete: () => txt.destroy(),
  });
}

/** Fountains off the far turnbuckles, to open and close a big match. */
export function firePyro(bout: EffectsBout): void {
  const bought = gameState.data.purchasedClosetUpgrades.includes('pyro_walkout');
  if (bout.match.areaMatchType || (bout.match.venueId !== 'stadium' && !bought)) return;
  const { postLeft, postRight, postY } = bout.stage.ring;
  [postLeft, postRight].forEach((x) => {
    const emitter = bout.add.particles(x, postY, 'px_spark', {
      speed: { min: 180, max: 360 },
      angle: { min: 258, max: 282 },
      gravityY: 420,
      scale: { start: 0.5, end: 0 },
      tint: [0xffd447, 0xff9f43, 0xffffff],
      lifespan: 700,
      frequency: 25,
      quantity: 3,
      duration: PYRO_MS,
    });
    emitter.setDepth(4);
    bout.time.delayedCall(PYRO_MS + 800, () => emitter.destroy());
  });
}

/** A Supernatural man's hit: a skull rises off it, and now and then he says something to chill the blood. */
export function haunt(bout: EffectsBout, u: CombatUnit, x: number, y: number): void {
  const skull = bout.add
    .text(x, y, '\u2620', { fontSize: `${Math.round(u.visibleHeight * 0.32)}px`, color: '#e9e4ff' })
    .setOrigin(0.5)
    .setDepth(950)
    .setAlpha(0.95);
  bout.tweens.add({
    targets: skull,
    y: y - u.visibleHeight * 0.6,
    alpha: 0,
    scale: 1.6,
    duration: 1100,
    ease: 'Quad.easeOut',
    onComplete: () => skull.destroy(),
  });
  if (Math.random() < SPOOKY_TALK_CHANCE) void say(bout, u, banter('spooky'), 1300);
}

export function mist(bout: EffectsBout, now: number): void {
  for (const u of [...bout.players, ...bout.rivals]) {
    const s = u.sprite;
    if (!s || u.ko || !s.visible || !u.styles.includes('Supernatural')) continue;
    const last = bout.mistAt.get(u.uid) ?? { x: s.x, due: 0 };
    const moving = Math.abs(s.x - last.x) > 0.5;
    if (now < last.due) {
      last.x = s.x;
      bout.mistAt.set(u.uid, last);
      continue;
    }
    bout.mistAt.set(u.uid, { x: s.x, due: now + (moving ? 70 : 420) });
    const w = u.visibleHeight * (0.18 + Math.random() * 0.12);
    const puff = bout.add
      .ellipse(
        s.x + (Math.random() - 0.5) * u.visibleHeight * 0.3,
        s.y - 2,
        w,
        w * 0.45,
        0x8b5cf6,
        moving ? 0.32 : 0.18
      )
      .setDepth(s.depth - 0.5);
    bout.tweens.add({
      targets: puff,
      y: puff.y - u.visibleHeight * 0.12,
      scaleX: 1.8,
      scaleY: 1.5,
      alpha: 0,
      duration: 900 + Math.random() * 500,
      onComplete: () => puff.destroy(),
    });
  }
}
