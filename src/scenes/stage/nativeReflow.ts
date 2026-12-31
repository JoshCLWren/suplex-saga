import { matchFiles, resultOf } from '../../data/moveFile/catalogue';
import { stagePixelsPerMetre } from '../three/modelScale';
import type { PairBoundsX } from '../three/pairBounds';
import type { CombatUnit } from '../BattleScene';
import type { Leg } from './nativeRun';
import type { Outcome, RingGeometry } from './types';
import { divePlacement } from './divePlacement';

interface Reflowable {
  o: {
    attacker: Pick<CombatUnit, 'unitScale' | 'homeX'>;
    target: Pick<CombatUnit, 'homeX' | 'homeY'>;
    move: { id: string };
    outcome: Outcome;
  };
  dir: 1 | -1;
  metre: number;
  origin: number;
  floor: number;
  anchor: { attackerX: number; targetX: number };
  legs: Leg[];
  target: Leg;
  fitX?: PairBoundsX;
  dive?: ReturnType<typeof divePlacement>;
}

/** A resize/HUD reflow moves the entire ring, not the wrestlers' local poses.
 * Rebase the active pair in the new shared stage metre, keeping the clip clock,
 * approach progress, impacts and held state intact. */
export function reflowNative(m: Reflowable, ring: RingGeometry): boolean {
  const { attacker, target } = m.o;
  const metre = stagePixelsPerMetre(attacker.unitScale);
  if (
    !Number.isFinite(metre) ||
    metre <= 0 ||
    (metre === m.metre &&
      attacker.homeX === m.anchor.attackerX &&
      target.homeX === m.anchor.targetX &&
      target.homeY === m.floor)
  )
    return false;
  const ratio = metre / m.metre;
  const targetX = (x: number) => target.homeX + (x - m.anchor.targetX) * ratio;
  const attackerX = (x: number) => attacker.homeX + (x - m.anchor.attackerX) * ratio;
  const defenderLocalX = (m.target.to - m.origin) / (m.dir * m.metre);
  const rope =
    m.dir > 0
      ? (ring.ropeAt?.(target.homeY) ?? ring.left)
      : ring.left + ring.right - (ring.ropeAt?.(target.homeY) ?? ring.left);
  m.legs = m.legs.map((leg, i) => ({
    ...leg,
    from: i === 0 ? attackerX(leg.from) : rope,
    to: i === 0 && m.legs.length > 1 ? rope : targetX(leg.to),
  }));
  m.target = { ...m.target, from: targetX(m.target.from), to: targetX(m.target.to) };
  if (m.fitX) m.fitX = [targetX(m.fitX[0]), targetX(m.fitX[1])];
  m.origin = targetX(m.origin);
  m.floor = target.homeY;
  m.metre = metre;
  m.anchor = { attackerX: attacker.homeX, targetX: target.homeX };
  if (m.dive) {
    const file = matchFiles.get(m.o.move.id);
    const result = file && resultOf(file, m.o.outcome);
    if (file && result) {
      m.dive = divePlacement(file, result, ring, m.dir, metre, m.target.from, defenderLocalX, m.floor);
      m.origin = m.dive.origin;
    }
  }
  return true;
}
