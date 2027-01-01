// Questions about one man, answered from the unit alone.
import { matchFiles, matchSpec } from '../../data/moveFile/catalogue';
import { retiredMove } from '../../data/moveFile/retired';
import Phaser from 'phaser';
import type { Condition } from '../../systems/matchRules';
import { MAX_MOMENTUM, type Mover, type Victim } from '../../systems/moveRules';
import { COMMON_MOVES, getMove, MOVES, type MoveSpec } from '../../data/moves';
import { THREE_D_MOVE_IDS, is3DMove } from '../../data/moves/threeD';
import { FREE_STRIKES, WRESTLER_TEMPLATES } from '../../data/roster';
import type { CombatUnit } from './types';
import type { BattleScene } from '../BattleScene';

/** All this module may touch of the scene. */
export type UnitRulesBout = Pick<BattleScene, 'players' | 'rivals'>;

export function conditionOf(u: CombatUnit): Condition {
  return { hpRatio: u.hp / u.maxHp, staRatio: u.sta / u.maxSta, down: u.down };
}

export function moverOf(u: CombatUnit): Mover {
  return { sta: u.sta, maxSta: u.maxSta, momentum: u.momentum, injury: u.injury, onTop: u.stance === 'top' };
}

export function victimOf(u: CombatUnit): Victim {
  return { stance: u.stance, hpRatio: u.hp / u.maxHp, staRatio: u.sta / u.maxSta };
}

type FacingRoot = Pick<CombatUnit, 'spatialContinuity'> & {
  sprite?: Pick<NonNullable<CombatUnit['sprite']>, 'x' | 'flipX'>;
};

/** Rear-only contact is determined by the actual projected horizontal roots.
 * Keep the ordinary stance for ambiguous/coincident roots and legacy layouts. */
export function rearStance(
  attacker: FacingRoot,
  target: FacingRoot & Pick<CombatUnit, 'stance'>
): CombatUnit['stance'] {
  if (
    !attacker.spatialContinuity ||
    !target.spatialContinuity ||
    !attacker.sprite ||
    !target.sprite ||
    (target.stance !== 'up' && target.stance !== 'back')
  )
    return target.stance;
  const dx = attacker.sprite.x - target.sprite.x;
  if (!Number.isFinite(dx) || dx === 0) return target.stance;
  return target.sprite.flipX === dx > 0 ? 'back' : 'up';
}

export function victimForMove(move: Pick<MoveSpec, 'group'>, attacker: CombatUnit, target: CombatUnit): Victim {
  const foe = victimOf(target);
  // A physically reoriented attacker can strike a turned opponent from the
  // front without rewriting the opponent's authored TURNED endpoint.
  if (move.group === 'behind') return { ...foe, stance: rearStance(attacker, target) };
  if (
    foe.stance === 'back' &&
    (move.group === 'strike' || move.group === 'grapple') &&
    rearStance(attacker, target) === 'up'
  )
    return { ...foe, stance: 'up' };
  return foe;
}

/** A wrestler with no remaining individual or team slot recovers at the exchange boundary before acting again. */
export function exchangeBeforeTurn(queue: readonly string[], u: Pick<CombatUnit, 'uid' | 'team'>): boolean {
  return !queue.includes(u.uid) && !queue.includes(`side:${u.team}`);
}

/** His own moves first, then the strikes of his type, then what every wrestler knows, then every built 3D move. */
export function knownMoves(
  u: Pick<CombatUnit, 'templateId' | 'signatureName'> & { moves: readonly Pick<CombatUnit['moves'][number], 'name'>[] }
): MoveSpec[] {
  const names = [
    ...u.moves.map((m) => m.name),
    ...(u.signatureName ? [u.signatureName] : []),
    ...FREE_STRIKES[WRESTLER_TEMPLATES[u.templateId]?.archetype ?? 'All-Rounder'],
    ...COMMON_MOVES,
  ];
  const built = THREE_D_MOVE_IDS.map((id) => MOVES.get(id)).filter((m): m is MoveSpec => !!m);
  return [
    ...new Map(
      [
        ...names.filter((name) => !retiredMove(name)).map((n) => getMove(n)),
        ...built,
        ...matchFiles.ready().map(matchSpec),
      ].map((m) => [m.id, m])
    ).values(),
  ]
    .filter((m) => {
      // The special cheat action owns Low Blow's referee and consequence rules.
      if (m.id === 'low_blow') return false;
      const file = matchFiles.get(m.id);
      return file ? file.status === 'ready' : is3DMove(m.id);
    })
    .sort((a, b) => Number(b.id === 'quick_jabs') - Number(a.id === 'quick_jabs'));
}

export function bodyX(u: CombatUnit): number {
  return u.sprite?.x ?? u.homeX;
}

export function foesOf(bout: UnitRulesBout, u: CombatUnit): CombatUnit[] {
  return (u.team === 'player' ? bout.rivals : bout.players).filter((f) => !f.ko && f.activeSlot >= 0 && !f.onApron);
}

export function specialist(u: CombatUnit): boolean {
  return u.styles.includes('Submission');
}

export function gainMomentum(u: CombatUnit, n: number): void {
  u.momentum = Phaser.Math.Clamp(u.momentum + n, 0, MAX_MOMENTUM);
}
