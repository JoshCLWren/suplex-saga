// Turns the menu choice into the thing that happens.
import { debitStamina, finishPaidAction } from './turnStamina';
import { handlePostMatchChoice } from './postMatchPhase';
import { circleOpponent } from './circleOpponent';
import { practiceMove } from './practiceBout';
import { clearActionNotice, showActionNotice } from './actionFeedback';
import { dragPlan, runGroundedDrag } from './groundedDrag';
import { runRebound } from './ropeRebound';
import { defendCorner } from './cornerDefense';
import { apronDive } from './apronDive';
import { apronShoulder } from './apronShoulder';
import type { Escape } from '../../systems/holds';
import { getMove, type MoveSpec } from '../../data/moves';
import type { CombatUnit } from './types';
import { DOUBLE_TEAM_STAMINA, DOUBLE_TEAM_PARTNER_STAMINA, TEAM_MOMENTUM } from './tuning';
import { areaMove, throwFood } from './areaMoves';
import { brassKnuckles } from './corner';
import { cageMove, executeClimb, pullDownClimber } from './cage';
import { climbPost, flee, rest, taunt } from './basicTurns';
import { escape, letGo, switchHold, wrench } from './submissions';
import { executePin } from './pins';
import { executeTandemAttack, executeTeamMoveAnimation } from './teamMoves';
import { executeThrowOut } from './overTheTop';
import { getBestUnlockedTeamMoveForUnit } from './boutRules';
import { getInTheRing, goOutAfter, throwOutside, waitForHim } from './ringside';
import { lowBlow, swingWeapon } from './cheating';
import { swingChair } from './ringsideChair';
import { reachUnder } from './underTheRing';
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
export type ActionsBout = Pick<
  BattleScene,
  'getMenu' | 'getUnit' | 'totalOffensiveMoves' | 'matchToken' | 'resumePaidAction' | 'scene'
> &
  AreaMovesBout &
  BasicTurnsBout &
  BoutRulesBout &
  CageBout &
  CheatingBout &
  CornerBout &
  HoldLockBout &
  OverTheTopBout &
  PinsBout &
  PosingBout &
  RingsideBout &
  SubmissionsBout &
  TeamMovesBout;

/** What one menu choice does. `id` is whatever follows the colon in the key. */
type Action = (bout: ActionsBout, u: CombatUnit, target: CombatUnit, id: string) => void;

/** Holding on, covering up and getting about. */
const MANOEUVRES: Record<string, Action> = {
  circle: (bout, u, target, id) => {
    if (id !== 'front' && id !== 'rear') return;
    const token = bout.matchToken;
    void circleOpponent(bout, u, target, id, (cost) => debitStamina(u, cost)).then((outcome) => {
      if (bout.matchToken !== token || !bout.scene.isActive() || bout.phase !== 'animating') return;
      if (outcome === 'refused') showActionNotice(bout, 'No room or stamina to circle.');
      if (bout.match.practice || outcome === 'refused') {
        bout.phase = 'player_menu';
        bout.emitSnapshot();
      } else finishPaidAction(bout, u);
    });
  },
  drag_ground: (bout, u, target) => {
    void runGroundedDrag(bout, u, target).then((ok) => {
      if (!ok) {
        showActionNotice(bout, bout.logText);
        bout.phase = 'player_menu';
        bout.emitSnapshot();
      }
    });
  },
  rope_run: (bout, u, target) => void runRebound(bout, u, target),
  corner_defend: (bout, u, target) => void defendCorner(bout, u, target),
  escape: (bout, _u, _target, id) => escape(bout, id as Escape),
  wrench: (bout) => wrench(bout),
  letgo: (bout) => letGo(bout),
  switch: (bout, _u, _target, id) => switchHold(bout, getMove(id)),
  breakup: (bout, u) => {
    const released = releaseHold(bout, `${u.name} BREAKS UP the hold!`);
    bout.emitSnapshot();
    void released.then(() => bout.time.delayedCall(800, () => bout.advanceTurn()));
  },
  flee: (bout, u) => flee(bout, u),
  end_turn: (bout, u) => bout.finishTurn(u),
  rest: (bout, u) => rest(bout, u),
  taunt: (bout, u) => taunt(bout, u),
  post: (bout, u) => climbPost(bout, u),
  get_in: (bout, u) => getInTheRing(bout, u),
  go_out: (bout, u) => goOutAfter(bout, u),
  wait_for_him: (bout, u) => waitForHim(bout, u),
  out_throw: (bout, u, target) => void throwOutside(bout, u, target),
};

/** Going at the other man. Each one counts as an offensive move. */
const ATTACKS: Record<string, Action> = {
  cage: (bout, u) => executeClimb(bout, u),
  pull: (bout, u, target) => void pullDownClimber(bout, u, target),
  throw: (bout, u, target) => void executeThrowOut(bout, u, target),
  pin: (bout, u, target) => void executePin(bout, u, target),
  cheat_pin: (bout, u, target) => void executePin(bout, u, target, { feetOnRopes: true }),
  move: (bout, u, target, id) => void bout.takeTurnWith(u, target, getMove(id)),
  weapon: (bout, u, target, id) => void swingWeapon(bout, u, target, id),
  cheat_strike: (bout, u, target) => void lowBlow(bout, u, target),
  chair: (bout, u, target) => void swingChair(bout, u, target),
  apron_dive: (bout, u, target) => void apronDive(bout, u, target),
  apron_shoulder: (bout, u, target) => void apronShoulder(bout, u, target),
  under_ring: (bout, u, target) => void reachUnder(bout, u, target),
  knux: (bout, u, target) => void brassKnuckles(bout, u, target),
  cage_slam: (bout, u, target) => void cageMove(bout, u, target, 'cage_slam'),
  cage_dive: (bout, u, target) => void cageMove(bout, u, target, 'cage_dive'),
  area: (bout, u, target) => void areaMove(bout, u, target),
  food: (bout, u, target) => void throwFood(bout, u, target),
  double: (bout, u, target, id) => {
    const partner = bout.getUnit(id);
    if (!partner) return bout.finishTurn(u);
    u.sta -= DOUBLE_TEAM_STAMINA;
    partner.sta = Math.max(0, partner.sta - DOUBLE_TEAM_PARTNER_STAMINA);
    executeTandemAttack(bout, u, partner, target);
  },
  team: (bout, u, target) => {
    const best = getBestUnlockedTeamMoveForUnit(bout, u);
    const partner = bout.getUnit(best?.partnerUid ?? null);
    if (!best || !partner) return bout.finishTurn(u);
    u.sta -= best.move.staminaCost;
    u.momentum -= TEAM_MOMENTUM;
    if (best.move.kind === 'assist') u.guarding = partner.guarding = true;
    executeTeamMoveAnimation(bout, u, partner, target, best.move);
  },
};

/** The one way the player acts. Anything the menu shows as locked is refused here too. */
export function doMenu(bout: ActionsBout, key: string, targetUid: string): void {
  if (handlePostMatchChoice(bout, key)) return;
  const entry = bout.getMenu(targetUid).find((e) => e.key === key);
  const u = bout.getUnit(bout.activeUnitUid);
  const target = bout.getUnit(targetUid);
  if (!entry || entry.locked || !u || !target) return;
  clearActionNotice(bout);
  const [kind, id] = [key.split(':')[0], key.slice(key.indexOf(':') + 1)];

  if (kind !== 'move' && kind !== 'rope_run') u.ropeRebound = undefined;
  if (kind === 'down') {
    standUp(bout, u);
    bout.emitSnapshot();
    return;
  }
  bout.phase = 'animating';
  const run = () => {
    const manoeuvre = MANOEUVRES[kind];
    if (manoeuvre) return manoeuvre(bout, u, target, id);
    bout.totalOffensiveMoves += 1;
    ATTACKS[kind]?.(bout, u, target, id);
  };
  // a partner stepping in on the man in his side's hold ends it before the next action
  if (bout.hold && u !== bout.hold.by && u.team === bout.hold.by.team && !['rest', 'taunt', 'post'].includes(kind))
    void releaseHold(bout).then(run);
  else run();
}

export async function takeTurnWith(
  bout: ActionsBout,
  attacker: CombatUnit,
  target: CombatUnit,
  move: MoveSpec,
  opts: { free?: boolean } = {}
): Promise<void> {
  if (pullDownClimber(bout, attacker, target)) return;
  const token = bout.matchToken;
  const practiceHpBefore = bout.match?.practice ? target.hp : undefined;
  const landed = await bout.performMove(attacker, target, move, opts);
  if (token !== bout.matchToken) return;
  if (landed === 'no-room') {
    bout.stage.focus(null);
    bout.stage.refereeHome();
    if (attacker.team === 'player') {
      if (!opts.free) bout.totalOffensiveMoves = Math.max(0, bout.totalOffensiveMoves - 1);
      showActionNotice(bout, bout.logText + (dragPlan(bout, attacker, target) ? ' Try Drag away from ropes.' : ''));
      bout.phase = 'player_menu';
      bout.emitSnapshot();
    } else {
      attacker.ropeRebound = undefined;
      rest(bout, attacker);
    }
    return;
  }
  if (bout.match?.practice) practiceMove(bout, attacker, target, move.id, landed, practiceHpBefore);
  // A roll-up is a pin: the count starts the moment he is folded over
  if (landed && move.id === 'roll_up' && !bout.match.isGauntlet) {
    await executePin(bout, attacker, target, { rolledUp: true });
    return;
  }
  // A zero-price imported attack cannot generate unlimited same-turn actions.
  if (opts.free || move.group === 'hold' || move.rules.stamina === 0) bout.finishTurn(attacker);
  else finishPaidAction(bout, attacker);
}
