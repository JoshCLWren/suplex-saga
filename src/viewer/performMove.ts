import type Phaser from 'phaser';
import { MOVES } from '../data/moves';
import { loadPairArt, PAIR_MOVES } from '../systems/pairArt';
import { PAINTED_WINS } from '../data/moves/pairs/winners';
import { ensureWrestlerTexture } from '../systems/characterRenderer';
import type { CombatUnit } from '../scenes/BattleScene';
import type { MoveStage } from '../scenes/MoveStage';
import type { BodyBuild } from '../types';

/** The parts of the match this borrows. */
interface Ring {
  players: CombatUnit[];
  rivals: CombatUnit[];
  stage: MoveStage;
  tweens: Phaser.Tweens.TweenManager;
  ringBox: { left: number; right: number };
  layoutArena(): void;
  restingSpot(u: CombatUnit): { x: number; y: number };
  applyUnitFacing(u: CombatUnit): void;
  setIdleExpression(u: CombatUnit): void;
}

/** `before` is the animation a painted move had before its painting. */
export type Version = 'today' | 'before';

export const hasBefore = (id: string): boolean => PAINTED_WINS.has(id);

/**
 * Puts two wrestlers of any body in the ring and has one do a move on the other, with the game's own move player.
 * It borrows the running match's two men, so the match must be waiting on the player's turn.
 */
export async function performMove(scene: Phaser.Scene, id: string, builds: [BodyBuild, BodyBuild], version: Version): Promise<void> {
  // the match keeps these to itself; the viewer is a workbench and reaches in
  const s = scene as unknown as Ring & Phaser.Scene;
  const move = MOVES.get(id)!;
  const u = s.players[0];
  const t = s.rivals[0];
  const pair = hasBefore(id) ? PAIR_MOVES[id] : undefined;
  if (pair && version === 'today') await loadPairArt(id, ...builds).catch((error) => console.error(error));

  [u, t].forEach((w, i) => {
    w.appearance = { ...w.appearance, build: builds[i], outfit: undefined };
    ensureWrestlerTexture(s, w.spriteKey, w.appearance, undefined, true, false);
    w.holding = undefined;
    w.climbing = false;
    w.down = false;
    w.onApron = false;
  });
  u.stance = move.group === 'diving' || move.group === 'toprope' ? 'top' : 'up';
  t.stance = move.rules.foe.includes('up') ? 'up' : move.rules.foe[0];
  s.stage.unlock();
  s.tweens.killAll();
  s.layoutArena();
  const mid = (s.ringBox.left + s.ringBox.right) / 2;
  u.homeX = mid - u.visibleHeight * 0.55;
  t.homeX = mid + t.visibleHeight * 0.4;
  t.lieX = mid;
  t.lieFace = 'up';
  for (const w of [u, t]) {
    const at = s.restingSpot(w);
    w.sprite!.setVisible(true).setPosition(at.x, at.y).setAngle(0).setTexture(w.spriteKey);
    s.applyUnitFacing(w);
    s.setIdleExpression(w);
    w.shadow?.setPosition(at.x, w.homeY);
  }

  // the whole ring stays in view
  Object.assign(s.stage, { follow: () => {}, focus: () => {} });
  // taking the painting away for one call is what "before" means
  if (pair && version === 'before') delete PAIR_MOVES[id];
  const keep = move.group === 'hold';
  const played = s.stage.play({
    attacker: u,
    target: t,
    move,
    outcome: 'land',
    keep,
    weapon: move.group === 'weapon' ? move.name : undefined,
    onImpact: () => {},
  });
  if (pair) PAIR_MOVES[id] = pair;
  await played;
  if (keep) s.stage.strain();
}
