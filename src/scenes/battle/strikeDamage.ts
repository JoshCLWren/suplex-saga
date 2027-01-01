// Shared actual damage rule. Practice disables only career scaling, random variance and style advantage.
import { hitCap, rivalEdge, softenHit } from '../../systems/matchRules';
import { getStyleEffectiveness } from '../../data/styles';
import { feltLabel, rawDamage, styleMultiplier } from '../../systems/damage';
import { gameState } from '../../systems/gameState';
import type { MoveSpec } from '../../data/moves';
import type { CombatUnit } from './types';
import type { StrikesBout } from './strikes';
import { HIT, TAUNT_DAMAGE, HOT_CROWD_DAMAGE, GUARD_DAMAGE, MAX_HYPE } from './tuning';

export function hitDamage(
  bout: Pick<StrikesBout, 'match' | 'crowdHype' | 'totalTurns' | 'exchange'>,
  attacker: CombatUnit,
  target: CombatUnit,
  move: MoveSpec,
  power: number,
  extra: boolean
): { dmg: number; label?: string; color: string } {
  const practice = Boolean(bout.match?.practice);
  const striking = move.group === 'strike' || move.group === 'ground' || move.group === 'weapon';
  let dmg = rawDamage(striking ? attacker.strike : attacker.grapple, power, target.def);
  if (attacker.tauntBuff) {
    dmg *= TAUNT_DAMAGE;
    attacker.tauntBuff = false;
  }
  if (!practice && attacker.team === 'player' && bout.crowdHype >= MAX_HYPE) dmg *= HOT_CROWD_DAMAGE;
  if (target.guarding) dmg *= GUARD_DAMAGE;

  const eff = getStyleEffectiveness(attacker.styles, target.styles);
  const rival = attacker.team === 'rival';
  const level = gameState.getAverageLevel();
  const mult = practice
    ? 1
    : styleMultiplier(eff.multiplier, {
        rival,
        plainStrike: striking && !extra,
        level,
      });
  const label = practice ? undefined : feltLabel(eff.label, eff.multiplier, mult);
  const wins = gameState.data.wins;
  if (rival && !practice) dmg *= rivalEdge(wins).damage;
  if (mult === 0) return { dmg: 0, label, color: eff.color };
  let final = Math.max(
    HIT.finalFloor,
    softenHit(
      Math.round(dmg * mult * (practice ? 1 : HIT.variance.low + Math.random() * HIT.variance.spread)),
      target.maxHp,
      hitCap(power)
    )
  );
  if (
    !practice &&
    attacker.team === 'rival' &&
    (bout.totalTurns === 0 || (wins < HIT.easyStart.winsUnder && bout.exchange === 1))
  ) {
    final = Math.min(final, Math.max(HIT.easyStart.floor, Math.round(target.maxHp * HIT.easyStart.hpShare)));
  }
  return { dmg: final, label, color: eff.color };
}
