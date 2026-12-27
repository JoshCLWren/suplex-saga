// Turns the menu choice into the thing that happens.
import type { Escape } from '../../systems/holds';
import { getMove, type MoveSpec } from '../../data/moves';
import type { CombatUnit } from './types';
import { DOUBLE_TEAM_STAMINA, TEAM_MOMENTUM } from './tuning';
import { areaMove, throwFood } from './areaMoves';
import { brassKnuckles } from './corner';
import { cageMove, executeClimb, pullDownClimber } from './cage';
import { climbPost, flee, rest, taunt } from './basicTurns';
import { escape, letGo, switchHold, wrench } from './submissions';
import { executePin } from './pins';
import { executeTandemAttack, executeTeamMoveAnimation } from './teamMoves';
import { executeThrowOut } from './overTheTop';
import { getBestUnlockedTeamMoveForUnit } from './boutRules';
import { getInTheRing, goOutAfter, throwOutside } from './ringside';
import { lowBlow, swingWeapon } from './cheating';
import { releaseHold } from './holdLock';
import { standUp } from './posing';
import type { AreaMovesBout } from './areaMoves';
import type { BasicTurnsBout } from './basicTurns';
import type { BoutRulesBout } from './boutRules';
import type { CageBout } from './cage';
import type { CheatingBout } from './cheating';
import type { CornerBout } from './corner';
import type { HoldLockBout } from './holdLock';
import type { OverTheTopBout } from './overTheTop';
import type { PinsBout } from './pins';
import type { PosingBout } from './posing';
import type { RingsideBout } from './ringside';
import type { SubmissionsBout } from './submissions';
import type { TeamMovesBout } from './teamMoves';
import type { BattleScene } from '../BattleScene';

/** All this module may touch of the scene. */
export type ActionsBout = Pick<BattleScene, 'getMenu' | 'getUnit' | 'totalOffensiveMoves'>
  & AreaMovesBout
  & BasicTurnsBout
  & BoutRulesBout
  & CageBout
  & CheatingBout
  & CornerBout
  & HoldLockBout
  & OverTheTopBout
  & PinsBout
  & PosingBout
  & RingsideBout
  & SubmissionsBout
  & TeamMovesBout;

/** The one way the player acts. Anything the menu shows as locked is refused here too. */
export function doMenu(bout: ActionsBout, key: string, targetUid: string): void {
  const entry = bout.getMenu(targetUid).find((e) => e.key === key);
  const u = bout.getUnit(bout.activeUnitUid);
  const target = bout.getUnit(targetUid);
  if (!entry || entry.locked || !u || !target) return;
  const [kind, id] = [key.split(':')[0], key.slice(key.indexOf(':') + 1)];

  if (kind === 'down') {
    standUp(bout, u);
    bout.emitSnapshot();
    return;
  }
  bout.phase = 'animating';
  // a partner stepping in on the man in his side's hold ends it
  if (bout.hold && u !== bout.hold.by && u.team === bout.hold.by.team && !['rest', 'taunt', 'post'].includes(kind)) releaseHold(bout);
  if (kind === 'escape') return escape(bout, id as Escape);
  if (kind === 'wrench') return wrench(bout);
  if (kind === 'letgo') return letGo(bout);
  if (kind === 'switch') return switchHold(bout, getMove(id));
  if (kind === 'breakup') {
    releaseHold(bout, `${u.name} BREAKS UP the hold!`);
    bout.emitSnapshot();
    bout.time.delayedCall(800, () => bout.advanceTurn());
    return;
  }
  if (kind === 'flee') return flee(bout, u);
  if (kind === 'rest') return rest(bout, u);
  if (kind === 'taunt') return taunt(bout, u);
  if (kind === 'post') return climbPost(bout, u);
  if (kind === 'get_in') return getInTheRing(bout, u);
  if (kind === 'go_out') return goOutAfter(bout, u);
  if (kind === 'out_throw') return void throwOutside(bout, u, target);

  bout.totalOffensiveMoves += 1;
  if (kind === 'cage') return executeClimb(bout, u);
  if (kind === 'pull') {
    pullDownClimber(bout, u, target);
    return;
  }
  if (kind === 'throw') return void executeThrowOut(bout, u, target);
  if (kind === 'pin') return void executePin(bout, u, target);
  if (kind === 'cheat_pin') return void executePin(bout, u, target, { feetOnRopes: true });
  if (kind === 'move') return void bout.takeTurnWith(u, target, getMove(id));
  if (kind === 'weapon') return void swingWeapon(bout, u, target, id);
  if (kind === 'cheat_strike') return void lowBlow(bout, u, target);
  if (kind === 'knux') return void brassKnuckles(bout, u, target);
  if (kind === 'cage_slam' || kind === 'cage_dive') return void cageMove(bout, u, target, kind);
  if (kind === 'area') return void areaMove(bout, u, target);
  if (kind === 'food') return void throwFood(bout, u, target);
  if (kind === 'double') {
    const partner = bout.getUnit(id);
    if (!partner) return bout.finishTurn(u);
    u.sta -= DOUBLE_TEAM_STAMINA;
    partner.sta = Math.max(0, partner.sta - 10);
    return executeTandemAttack(bout, u, partner, target);
  }
  if (kind === 'team') {
    const best = getBestUnlockedTeamMoveForUnit(bout, u);
    const partner = bout.getUnit(best?.partnerUid ?? null);
    if (!best || !partner) return bout.finishTurn(u);
    u.sta -= best.move.staminaCost;
    u.momentum -= TEAM_MOMENTUM;
    if (best.move.kind === 'assist') u.guarding = partner.guarding = true;
    executeTeamMoveAnimation(bout, u, partner, target, best.move);
  }
}

export async function takeTurnWith(bout: ActionsBout, attacker: CombatUnit, target: CombatUnit, move: MoveSpec, opts: { free?: boolean } = {}): Promise<void> {
  if (pullDownClimber(bout, attacker, target)) return;
  const landed = await bout.performMove(attacker, target, move, opts);
  // A roll-up is a pin: the count starts the moment he is folded over
  if (landed && move.id === 'roll_up' && !bout.match.isGauntlet) {
    await executePin(bout, attacker, target, { rolledUp: true });
    return;
  }
  bout.finishTurn(attacker);
}
