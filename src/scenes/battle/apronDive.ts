// Off the apron: a man still in the ring dives onto the one out on the floor, and both end up out there.
import { getMove } from '../../data/moves';
import { WRESTLER_TEMPLATES } from '../../data/roster';
import { climbKind } from '../../systems/climbChance';
import { CRASH_DAMAGE } from '../../systems/matchRules';
import { landChance, momentumGain } from '../../systems/moveRules';
import { POSE } from '../../systems/paperDoll';
import { sound } from '../../systems/audio';
import { flashDamage, showFloatingText, spawnImpactBurst } from './effects';
import { addCrowdHype, knockDown, rollInjury } from './falls';
import { putOutside, type RingsideBout } from './ringside';
import { atRingside } from './ringsideChair';
import { hitDamage, type StrikesBout } from './strikes';
import { tween, wait, walk } from './timing';
import { gainMomentum, victimOf } from './unitRules';
import { APRON_DIVE, HIT_STAMINA_SHARE, HYPE, REMEMBERED_MOVES } from './tuning';
import type { CombatUnit } from './types';
import type { BattleScene } from '../BattleScene';

export type ApronDiveBout = RingsideBout & StrikesBout;

/** On his feet in the ring, with the other man out on the floor beside it. */
export function canDiveOffApron(
  bout: Pick<BattleScene, 'match' | 'outside'>,
  u: CombatUnit,
  target: CombatUnit
): boolean {
  return u.stance === 'up' && !bout.outside.has(u.uid) && atRingside(bout, target);
}

/** High flyers take it often, big men hardly ever. */
export function rivalDives(bout: Pick<BattleScene, 'match' | 'outside'>, u: CombatUnit, target: CombatUnit): boolean {
  if (!canDiveOffApron(bout, u, target) || u.sta < APRON_DIVE.stamina) return false;
  const kind = climbKind(WRESTLER_TEMPLATES[u.templateId]?.archetype, u.styles);
  return Math.random() < APRON_DIVE.rival[kind];
}

export async function apronDive(bout: ApronDiveBout, u: CombatUnit, target: CombatUnit): Promise<void> {
  const move = getMove('Diving Crossbody');
  const name = 'Apron Dive';
  const recent = bout.recentMoves.get(u.uid) ?? [];
  const repeats = recent.filter((id) => id === move.id).length;
  const lands = Math.random() < landChance(move, u, victimOf(target), repeats);
  bout.recentMoves.set(u.uid, [...recent, move.id].slice(-REMEMBERED_MOVES));
  u.sta = Math.max(0, u.sta - APRON_DIVE.stamina);
  bout.phase = 'animating';
  bout.logText = `${u.name} steps out onto the apron...`;
  bout.emitSnapshot();
  await leap(bout, u, target, lands);

  if (lands) {
    const { dmg } = hitDamage(bout, u, target, move, APRON_DIVE.power, false);
    target.hp = Math.max(0, target.hp - dmg);
    target.sta = Math.max(0, target.sta - Math.round(dmg * HIT_STAMINA_SHARE));
    layOut(target, target.sprite?.x ?? target.homeX, 'up');
    showFloatingText(bout, target.lieX, target.homeY - target.visibleHeight * 0.7, `-${dmg}`, '#ff6b6b');
    bout.logText = `${u.name} dives off the apron onto ${target.name}! ${dmg} DMG!`;
    gainMomentum(u, momentumGain(move));
    if (u.team === 'player') addCrowdHype(bout, Math.round(HYPE.move.base + APRON_DIVE.power * HYPE.move.perPower));
    rollInjury(bout, target, dmg);
    bout.usedMoves.add(name);
    if (target.hp <= 0) knockDown(bout, target);
  } else {
    const dmg = Math.round(u.maxHp * CRASH_DAMAGE.diving);
    u.hp = Math.max(0, u.hp - dmg);
    layOut(u, u.sprite?.x ?? u.homeX, 'down');
    showFloatingText(bout, u.lieX, u.homeY - u.visibleHeight * 0.6, `-${dmg}`, '#ff8a47');
    bout.logText = `${target.name} gets out of the way! ${u.name} hits nothing but floor!`;
    if (u.hp <= 0) knockDown(bout, u);
  }

  // he is out there with him now, and the count starts again
  putOutside(bout, u, true);
  bout.emitSnapshot();
  await wait(bout, 900);
  bout.finishTurn(u);
}

function layOut(u: CombatUnit, x: number, face: 'up' | 'down'): void {
  u.stance = 'down';
  u.stunned = 0;
  u.climbing = false;
  u.lieX = x;
  u.lieFace = face;
}

/** Along the ring until he is over his man, up, and down to the floor. A miss comes down beside him. */
async function leap(bout: ApronDiveBout, u: CombatUnit, target: CombatUnit, lands: boolean): Promise<void> {
  const s = u.sprite;
  const t = target.sprite;
  if (!s || !t) return;
  const tall = u.visibleHeight;
  const aside = lands ? 0 : (t.x < bout.scale.width / 2 ? 1 : -1) * tall * 0.9;
  await walk(bout, u, t.x, s.y);
  s.setFrame(POSE.OVERHEAD);
  await wait(bout, 260);
  s.setDepth(t.depth + 1).setFrame(POSE.AIRBORNE);
  await tween(bout, { targets: s, y: s.y - tall * 0.5, duration: 220, ease: 'Quad.easeOut' });
  await tween(bout, { targets: s, x: t.x + aside, y: target.homeY, duration: 300, ease: 'Quad.easeIn' });
  s.setFrame(lands ? POSE.FLAT : POSE.FACE_DOWN);
  sound.playSfx('sfx_slam');
  bout.cameras.main.shake(220, 0.012);
  if (lands) {
    sound.playSfx('sfx_crowd_pop', { volume: 0.9 });
    spawnImpactBurst(bout, t.x, target.homeY - target.visibleHeight * 0.3, 0xffd447, 14);
    flashDamage(bout, t);
    t.setFrame(POSE.FLAT);
  }
  await wait(bout, 320);
}
