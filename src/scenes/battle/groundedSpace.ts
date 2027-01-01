import { matchFiles, matchSpec } from '../../data/moveFile/catalogue';
import type { MoveSpec } from '../../data/moves';
import type { CombatUnit } from './types';
import type { NativeRequest, PlacementVerdict } from '../stage/nativePreparation';
import type { MoveStage } from '../MoveStage';
import type { BattleScene } from '../BattleScene';
import { ordinaryPinCandidates } from './pinCover';
import { knownMoves, moverOf, victimForMove } from './unitRules';
import { reboundBonus } from './reboundRules';
import { whyNot } from '../../systems/moveRules';
import { PIN_STAMINA } from './tuning';

export const NO_GROUND_ROOM = 'Not enough room between the ropes';
export const UNVERIFIED_GROUND_ROOM = ' · space unverified';
type GroundStage = Pick<MoveStage, 'ring'> & Partial<Pick<MoveStage, 'groundSpace' | 'warmGroundSpace'>>;
type GroundBout = Pick<BattleScene, 'stage' | 'match' | 'outside' | 'hasRopes'>;

function supported(stage: GroundStage | undefined, u: CombatUnit, target: CombatUnit): boolean {
  return Boolean(
    stage?.ring?.nativeDepth &&
    stage.groundSpace &&
    u.spatialContinuity &&
    target.spatialContinuity &&
    u.sprite &&
    target.sprite &&
    u.stance === 'up' &&
    target.stance === 'down'
  );
}

function moveRequest(
  stage: GroundStage | undefined,
  u: CombatUnit,
  target: CombatUnit,
  move: MoveSpec
): NativeRequest | undefined {
  if (!supported(stage, u, target) || move.group !== 'ground' || matchFiles.get(move.id)?.status !== 'ready') return;
  return { attacker: u, target, move, outcome: 'land', fitRing: true };
}

function pinRequests(stage: GroundStage | undefined, u: CombatUnit, target: CombatUnit): NativeRequest[] {
  if (!supported(stage, u, target)) return [];
  return ordinaryPinCandidates(u, target).map((file) => ({
    attacker: u,
    target,
    move: matchSpec(file),
    internalFile: file,
    outcome: 'land',
  }));
}

export function groundMoveSpace(
  stage: GroundStage | undefined,
  u: CombatUnit,
  target: CombatUnit,
  move: MoveSpec
): PlacementVerdict | undefined {
  const request = moveRequest(stage, u, target, move);
  return request ? stage?.groundSpace?.(request) : undefined;
}

export function groundPinSpace(
  stage: GroundStage | undefined,
  u: CombatUnit,
  target: CombatUnit
): PlacementVerdict | undefined {
  const requests = pinRequests(stage, u, target);
  if (!requests.length || !stage?.groundSpace) return;
  const results = requests.map((request) => stage.groundSpace!(request));
  return results.includes('fits') ? 'fits' : results.every((value) => value === 'no-room') ? 'no-room' : 'unknown';
}

/** Warm only presently legal ordinary grounded moves and the two real covers
 * in a supported singles opportunity. The stage serializes CPU measurements
 * and returns no work for cached or unavailable source contexts. */
export function warmGroundedOptions(bout: GroundBout, u: CombatUnit, target: CombatUnit): Promise<void> | undefined {
  const stage = bout.stage;
  if (
    !supported(stage, u, target) ||
    !stage.warmGroundSpace ||
    bout.match.format !== '1v1' ||
    bout.match.isGauntlet ||
    bout.match.isSteelCage ||
    bout.outside.size ||
    !bout.hasRopes()
  )
    return;
  const requests: NativeRequest[] = u.sta >= PIN_STAMINA ? pinRequests(stage, u, target) : [];
  for (const move of knownMoves(u)) {
    if (move.group !== 'ground') continue;
    if (whyNot(move, { ...moverOf(u), momentum: u.momentum + reboundBonus(u) }, victimForMove(move, u, target), true))
      continue;
    const request = moveRequest(stage, u, target, move);
    if (request) requests.push(request);
  }
  const work = requests.flatMap((request) => {
    const pending = stage.warmGroundSpace(request);
    return pending ? [pending] : [];
  });
  return work.length ? Promise.all(work).then(() => {}) : undefined;
}
