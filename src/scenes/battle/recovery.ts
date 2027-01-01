import type { CombatUnit } from './types';
import { TURN_BREATHER } from '../../systems/moveRules';
import { POSE } from '../../systems/paperDoll';
import { standUp, setIdleExpression, type PosingBout } from './posing';
import { wait, type TimingBout } from './timing';
import type { BattleScene } from '../BattleScene';

type Fighter = Pick<
  CombatUnit,
  | 'uid'
  | 'team'
  | 'hp'
  | 'maxHp'
  | 'sta'
  | 'maxSta'
  | 'stance'
  | 'down'
  | 'ko'
  | 'spatialContinuity'
  | 'knockedOff'
  | 'held'
>;
const ratio = (value: number, max: number) => Math.max(0, Math.min(1, value / Math.max(1, max)));
const recoveryScore = (u: Fighter) => ratio(u.hp, u.maxHp) + ratio(u.sta, u.maxSta);

/** Zero-health knockdowns retain their separate finish/revival rules. */
export const gymRecoverable = (u: Fighter) =>
  Boolean(u.spatialContinuity && u.stance === 'down' && u.hp > 0 && !u.down && !u.ko && !u.knockedOff && !u.held);
export function recoveryCost(u: Fighter) {
  const base = 4;
  const injuryExertion = 6;
  return base + Math.round(injuryExertion * (1 - ratio(u.hp, u.maxHp)));
}

/** Both physically down: give the fresher wrestler the next action, retaining the other's turn.
 * On ties keep the existing queue order. A wrestler may reclaim initiative after his own throw.
 * This is not used during locked holds, or for tag/other special matches. */
export function recoveryQueue(queue: string[], active: Fighter[], turnsThisExchange: number, held = false): string[] {
  if (held || !queue.length || active.length !== 2 || !active.every(gymRecoverable)) return queue;
  // The original two-turn singles exchange can be extended by at most one reclaimed initiative.
  // Once two attempts have been consumed, finish the queued turn before another race.
  const canReclaim = turnsThisExchange < active.length;
  const eligible = active.filter((u) => Math.min(u.maxSta, u.sta + TURN_BREATHER) >= recoveryCost(u));
  if (!eligible.length) return queue;
  // Ordinary ring singles use side slots, while brawl/other queues may contain explicit UIDs.
  // Keep the original slot when moving it; never add a UID alongside the same side slot.
  const matches = (slot: string, u: Fighter) => slot === u.uid || slot === `side:${u.team}`;
  const promote = (u: Fighter): string[] => {
    const existing = queue.find((slot) => matches(slot, u));
    if (!existing && !canReclaim) return queue;
    const slot = existing ?? (queue.some((q) => q.startsWith('side:')) ? `side:${u.team}` : u.uid);
    return [slot, ...queue.filter((q) => !matches(q, u))];
  };
  if (eligible.length === 1) return promote(eligible[0]);
  const [a, b] = eligible;
  const delta = recoveryScore(a) - recoveryScore(b);
  const winner = delta === 0 ? eligible.find((u) => matches(queue[0], u)) : delta > 0 ? a : b;
  return winner ? promote(winner) : queue;
}

type RecoveryBout = PosingBout & TimingBout & Pick<BattleScene, 'phase' | 'logText' | 'emitSnapshot'>;

/** The existing model support atlas supplies the settled poses. No movement of the ground anchor,
 * no sprite rescaling and no attack while the scene clock is still recovering. */
export async function recoverGymPosture(bout: RecoveryBout, u: CombatUnit): Promise<boolean> {
  if (!gymRecoverable(u)) return false;
  const cost = recoveryCost(u);
  const hp = u.hp;
  const stillRecovering = () => bout.phase === 'animating' && gymRecoverable(u) && u.hp === hp;
  bout.phase = 'animating';
  if (u.sta < cost) {
    bout.logText = u.name + ' is too exhausted to get up yet!';
    bout.emitSnapshot();
    return false;
  }
  bout.logText = u.name + ' fights to his feet!';
  bout.emitSnapshot();
  const frames =
    u.lieFace === 'down'
      ? [POSE.GETUP_FACE_PUSH, POSE.GETUP_KNEE, POSE.GETUP_HANDS_KNEES, POSE.GETUP_FOOT]
      : u.lieFace === 'side'
        ? [POSE.GETUP_ELBOW, POSE.GETUP_KNEE, POSE.GETUP_HANDS_KNEES, POSE.GETUP_FOOT]
        : [POSE.GETUP_ROLL, POSE.GETUP_ELBOW, POSE.GETUP_KNEE, POSE.GETUP_FOOT];
  // Same 580ms recovery window and stamina charge as before; only the grounded poses change.
  await wait(bout, 90);
  for (const [index, frame] of frames.entries()) {
    if (!stillRecovering()) return false;
    u.sprite?.setFrame(frame);
    await wait(bout, [110, 130, 120, 130][index]);
  }
  if (!stillRecovering()) return false;
  if (u.sta < cost) return false;
  u.sta -= cost;
  standUp(bout, u);
  setIdleExpression(u);
  return true;
}
