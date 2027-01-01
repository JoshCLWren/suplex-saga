// Where a man stands and which picture of him is up between actions.
import { addShadow, solesY } from '../shadow';
import Phaser from 'phaser';
import { whenWrestlerTextureReady } from '../../systems/characterRenderer';
import { matchFiles } from '../../data/moveFile/catalogue';
import type { MoveSpec } from '../../data/moves';
import { POSE } from '../../systems/paperDoll';
import { walkTo } from '../RoyalBrawl';
import type { CombatUnit } from './types';
import { WALK_HOME_MS, BLOWN_LOOK_SHARE } from './tuning';
import { perchSupportY } from '../stage/perchCamera';
import type { BattleScene } from '../BattleScene';

// How far up the cage a climber hangs, as a share of his own height
const CLIMB_HEIGHT = 0.45;

/** All this module may touch of the scene. */
export type PosingBout = Pick<
  BattleScene,
  | 'add'
  | 'brawl'
  | 'lastTopHudSafeY'
  | 'outside'
  | 'phaserScene'
  | 'players'
  | 'ringBox'
  | 'rivals'
  | 'stage'
  | 'tweens'
>;

export function spawnAllUnitSprites(bout: PosingBout): void {
  const createFor = (u: CombatUnit) => {
    u.shadow = addShadow(bout.phaserScene).setDepth(5).setVisible(false);
    u.sprite = bout.add.sprite(0, 0, u.spriteKey, 0).setOrigin(0.5, 1).setDepth(25).setVisible(false);
    applyUnitFacing(u);
    whenWrestlerTextureReady(u.spriteKey, () => {
      if (!u.sprite?.active || !u.shadow?.active) return;
      if (u.ko || (u.activeSlot < 0 && !bout.brawl)) return;
      u.sprite.setVisible(true);
      const upInTheRing = bout.outside.size > 0 && !bout.outside.has(u.uid);
      u.shadow.setVisible(!upInTheRing);
      trackShadows(bout);
    });
  };
  bout.players.forEach(createFor);
  bout.rivals.forEach(createFor);
}

export function applyUnitFacing(u: CombatUnit, initial = false): void {
  if (!u.sprite || (u.spatialContinuity && !initial)) return;
  // All modular wrestler sprites natively face RIGHT; rivals flipX to face LEFT!
  const turned = u.stance === 'back' && !u.down;
  u.sprite.setFlipX((u.team === 'rival') !== turned);
}

/** How high a climber hangs. Short screens have less room before his head leaves the top. */
export function climbRise(bout: PosingBout, u: CombatUnit): number {
  const room = u.homeY - u.visibleHeight * 1.12 - bout.lastTopHudSafeY;
  return Phaser.Math.Clamp(room, u.visibleHeight * 0.16, u.visibleHeight * CLIMB_HEIGHT);
}

/** Where he waits between turns: his own spot, flat inside the screen edges, or up the cage. */
export function restingSpot(bout: PosingBout, u: CombatUnit): { x: number; y: number } {
  if (u.climbing) return { x: u.homeX, y: u.homeY - climbRise(bout, u) };
  if (u.stance === 'top') {
    return {
      x: u.team === 'player' ? bout.stage.ring.postLeft : bout.stage.ring.postRight,
      y: perchSupportY(u.sprite, bout.stage.ring.postY),
    };
  }
  if (u.spatialContinuity && u.sprite) return { x: u.sprite.x, y: u.sprite.y };
  if (u.stance !== 'down') return { x: u.homeX, y: u.homeY };
  const reach = u.visibleHeight * 0.55;
  const { left, right } = bout.ringBox;
  return {
    x: Phaser.Math.Clamp(u.lieX || u.homeX, left + reach, Math.max(left + reach, right - reach)),
    y: u.homeY,
  };
}

export function setIdleExpression(u: CombatUnit): void {
  if (!u.sprite || u.ko) return;
  if (u.stance === 'down') {
    u.sprite
      .setAngle(0)
      .setFrame(u.lieFace === 'down' ? POSE.FACE_DOWN : u.lieFace === 'side' ? POSE.SIDE_DOWN : POSE.FLAT);
    return;
  }
  if (u.stance === 'top') {
    u.sprite.setAngle(0).setFrame(u.spatialContinuity ? POSE.IDLE : POSE.OVERHEAD);
    return;
  }
  if (u.climbing) {
    u.sprite.setAngle(0).setFrame(POSE.OVERHEAD);
    return;
  }
  // Frame 6 = exhausted (panting/sweating) when low stamina; Frame 0 = normal determined idle
  u.sprite
    .setAngle(0)
    .setFrame(u.onApron ? POSE.STAND : u.sta / Math.max(1, u.maxSta) <= BLOWN_LOOK_SHARE ? POSE.EXHAUSTED : POSE.IDLE);
}

export function standUp(bout: PosingBout, u: CombatUnit): void {
  const turned = u.stance === 'back';
  const dismount = u.stance === 'top';
  u.stance = 'up';
  u.stunned = 0;
  applyUnitFacing(u);
  if (turned && u.spatialContinuity && u.sprite) {
    const foe = (u.team === 'player' ? bout.rivals : bout.players).find(
      (m) => m.sprite && m.activeSlot >= 0 && !m.ko && !m.onApron
    );
    // Recover the eligible facing without moving either wrestler to his assigned team side.
    if (foe?.sprite && foe.sprite.x !== u.sprite.x) u.sprite.setFlipX(foe.sprite.x < u.sprite.x);
  }
  setIdleExpression(u);
  goHome(bout, u, 200, dismount);
}

/** Returns how long he will take to get there. */
export function goHome(bout: PosingBout, u: CombatUnit, ms: number, forceHome = false): number {
  if (!u.sprite || (u.spatialContinuity && !forceHome && !u.climbing && u.stance !== 'top')) return 0;
  const rest = forceHome ? { x: u.homeX, y: u.homeY } : restingSpot(bout, u);
  // on his feet he walks back; lying or climbing he is only nudged into place
  if (u.stance === 'up' && !u.climbing) {
    const far = Math.hypot(rest.x - u.sprite.x, rest.y - u.sprite.y);
    if (far > u.visibleHeight * 0.25) {
      const arrived = () => {
        applyUnitFacing(u);
        setIdleExpression(u);
      };
      return (
        walkTo(bout.phaserScene, u, rest.x, rest.y, {
          maxMs: WALK_HOME_MS,
          arrived,
        })?.duration ?? 0
      );
    }
  }
  bout.tweens.add({
    targets: u.sprite,
    x: rest.x,
    y: rest.y,
    duration: ms,
    ease: 'Quad.easeOut',
  });
  return ms;
}

/** Keeps each shadow on the mat under the middle of the body, however far it is lifted or turned. */
export function trackShadows(bout: PosingBout): void {
  for (const u of [...bout.players, ...bout.rivals]) {
    if (!u.sprite?.visible || !u.shadow) continue;
    if (!bout.stage.playing) u.groundY = undefined;
    const lean = Math.sin(u.sprite.rotation) * u.visibleHeight * 0.5;
    u.shadow.setPosition(
      u.sprite.x + lean,
      solesY(u.sprite, u.groundY ?? (u.spatialContinuity && u.stance !== 'top' ? u.sprite.y : u.homeY))
    );
  }
}

/** Puts a man in the state a move leaves him in: up, turned around or flat on the mat. */
export function leave(target: CombatUnit, move: MoveSpec): void {
  const next = move.rules.leaves;
  if (next !== target.stance) target.stunned = 0;
  target.stance = next;
  target.climbing = false;
  if (next !== 'down') return;
  const end = move.keys.at(-1)?.d;
  const s = target.sprite;
  target.lieX = s ? s.x + Math.sin(s.rotation) * target.visibleHeight * 0.5 : target.homeX;
  // Native playback already set the face from its actual sampled skeleton, not the empty matchSpec keys.
  if (matchFiles.get(move.id)) return;
  target.lieFace = end?.p === 'onbelly' || end?.p === 'bellypulled' ? 'down' : 'up';
}
