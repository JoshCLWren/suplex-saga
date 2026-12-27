// On the way back in: up onto the apron and a shoulder through the ropes into the man inside.
import { getMove } from '../../data/moves';
import { countLimit } from '../../systems/ringside';
import { landChance, momentumGain } from '../../systems/moveRules';
import { POSE } from '../../systems/paperDoll';
import { sound } from '../../systems/audio';
import { climbIn } from './climbIn';
import { flashDamage, showFloatingText, spawnImpactBurst } from './effects';
import { addCrowdHype, knockDown, rollInjury } from './falls';
import { setIdleExpression } from './posing';
import { putOutside, type RingsideBout } from './ringside';
import { hitDamage, type StrikesBout } from './strikes';
import { tween, wait } from './timing';
import { gainMomentum, victimOf } from './unitRules';
import { APRON_SHOULDER, HIT_STAMINA_SHARE, HYPE, REMEMBERED_MOVES, RIVAL } from './tuning';
import type { CombatUnit } from './types';
import type { BattleScene } from '../BattleScene';

export type ApronShoulderBout = RingsideBout & StrikesBout;

/** Out on the floor and on his feet, with the other man standing inside. */
export function canShoulderIn(bout: Pick<BattleScene, 'outside'>, u: CombatUnit, target: CombatUnit): boolean {
  return (
    bout.outside.has(u.uid) &&
    !bout.outside.has(target.uid) &&
    u.stance === 'up' &&
    target.stance === 'up' &&
    !target.climbing
  );
}

/** Now and then, and never with the count close: a miss leaves him out there. */
export function rivalShoulders(
  bout: Pick<BattleScene, 'match' | 'outside' | 'ringCount'>,
  u: CombatUnit,
  target: CombatUnit
): boolean {
  if (!canShoulderIn(bout, u, target) || u.sta < APRON_SHOULDER.stamina) return false;
  const limit = countLimit(bout.match);
  if (limit !== null && bout.ringCount >= limit - RIVAL.countMargin) return false;
  return Math.random() < APRON_SHOULDER.rival;
}

export async function apronShoulder(bout: ApronShoulderBout, u: CombatUnit, target: CombatUnit): Promise<void> {
  const move = getMove('Flying Shoulder Block');
  const name = 'Apron Shoulder';
  const recent = bout.recentMoves.get(u.uid) ?? [];
  const repeats = recent.filter((id) => id === move.id).length;
  const lands = Math.random() < landChance(move, u, victimOf(target), repeats);
  bout.recentMoves.set(u.uid, [...recent, move.id].slice(-REMEMBERED_MOVES));
  u.sta = Math.max(0, u.sta - APRON_SHOULDER.stamina);
  bout.phase = 'animating';

  if (!lands) {
    bout.logText = `${u.name} hops up on the apron, and ${target.name} knocks him back to the floor!`;
    bout.emitSnapshot();
    const s = u.sprite;
    if (s) await tween(bout, { targets: s, y: s.y - u.visibleHeight * 0.25, duration: 240, yoyo: true });
    sound.playSfx('sfx_timing_miss');
  } else {
    bout.logText = `${u.name} hops up on the apron...`;
    putOutside(bout, u, false);
    bout.emitSnapshot();
    let hit = false;
    const connect = () => {
      hit = true;
      strike(bout, u, target, name);
    };
    const t = target.sprite;
    await climbIn(bout, u, t ? { at: t, strike: (dir) => spring(bout, u, target, dir, connect) } : undefined);
    // somebody else still on the floor: no ropes in view, but the shoulder still counts
    if (!hit) connect();
  }
  bout.emitSnapshot();
  await wait(bout, 900);
  bout.finishTurn(u);
}

/** Off the middle rope at him and back to where he started. */
async function spring(
  bout: ApronShoulderBout,
  u: CombatUnit,
  target: CombatUnit,
  dir: 1 | -1,
  connect: () => void
): Promise<void> {
  const s = u.sprite;
  const t = target.sprite;
  if (!s || !t) return;
  const from = { x: s.x, y: s.y };
  const tall = u.visibleHeight;
  s.setFrame(POSE.AIRBORNE).setDepth(t.depth + 1);
  await tween(bout, {
    targets: s,
    x: t.x + dir * tall * 0.3,
    y: t.y - tall * 0.25,
    duration: 280,
    ease: 'Quad.easeIn',
  });
  connect();
  await wait(bout, 260);
  await tween(bout, { targets: s, x: from.x, y: from.y, duration: 240, ease: 'Sine.easeOut' });
  setIdleExpression(target);
}

function strike(bout: ApronShoulderBout, u: CombatUnit, target: CombatUnit, name: string): void {
  const move = getMove('Flying Shoulder Block');
  const { dmg } = hitDamage(bout, u, target, move, APRON_SHOULDER.power, false);
  target.hp = Math.max(0, target.hp - dmg);
  target.sta = Math.max(0, target.sta - Math.round(dmg * HIT_STAMINA_SHARE));
  const t = target.sprite;
  sound.playSfx('sfx_hit');
  if (t) {
    t.setFrame(POSE.HURT);
    spawnImpactBurst(bout, t.x, t.y - target.visibleHeight * 0.5, 0xffd447, 10);
    flashDamage(bout, t);
    showFloatingText(bout, t.x, t.y - target.visibleHeight, `-${dmg}`, '#ff6b6b');
  }
  bout.logText = `${u.name} drives a shoulder through the ropes into ${target.name}! ${dmg} DMG!`;
  gainMomentum(u, momentumGain(move));
  if (u.team === 'player') addCrowdHype(bout, Math.round(HYPE.move.base + APRON_SHOULDER.power * HYPE.move.perPower));
  rollInjury(bout, target, dmg);
  bout.usedMoves.add(name);
  if (target.hp <= 0) knockDown(bout, target);
}
