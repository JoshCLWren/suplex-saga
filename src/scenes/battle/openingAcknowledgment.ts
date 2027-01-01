import type { Man, Target } from '../../data/moveFile/body';
import type { Move, Pose } from '../../data/moveFile/move';
import { matchSpec } from '../../data/moveFile/catalogue';
import type { MoveStage } from '../MoveStage';
import { matchStillCurrent, ringBellWhenReady, type BellBout } from './bell';
import { gameState } from '../../systems/gameState';
import { rememberOpeningRespect } from './openingConduct';
import type { CombatUnit } from './types';

export type OpeningAcknowledgment = 'respect' | 'decline';

const point = (forward: number, up: number, right: number): Man['hips'] => ({ from: 'start', forward, up, right });
const space = (forward: number, up: number, right: number): Target => ({ kind: 'space', ...point(forward, up, right) });
const foot = (x: number, z: number): Man['leftFoot'] => ({
  target: space(x, 0, z),
  touches: 'sole',
  slides: 'no',
  knee: null,
});
const hand = (target: Target, shape: Man['rightHand']['shape']): Man['rightHand'] => ({
  target,
  shape,
  palm: null,
  elbow: null,
});
const calm = hand({ kind: 'relaxed' }, 'grip');

function stance(x: number, facing: 0 | 180, rightHand = calm, nod = 0, turn = 0): Man {
  const direction = facing === 0 ? 1 : -1;
  return {
    hips: point(x, 0.94, 0),
    facing,
    pitch: 0,
    roll: 0,
    chest: { bend: nod / 5, side: 0, twist: 0 },
    head: { nod, turn },
    leftHand: calm,
    rightHand,
    leftFoot: foot(x - direction * 0.15, direction * 0.17),
    rightFoot: foot(x + direction * 0.15, -direction * 0.17),
  };
}

export function acknowledgmentFile(choice: OpeningAcknowledgment): Move {
  const left = stance(-0.92, 0);
  const right = stance(0, 180);
  const offer = hand(space(-0.41, 1.05, -0.025), 'open');
  const pose = (id: string, seconds: number, attacker: Man, defender: Man): Pose => ({
    id,
    seconds,
    ease: 'smooth',
    attacker,
    defender,
  });
  const meeting =
    choice === 'respect'
      ? pose(
          'accept',
          0.85,
          stance(-0.92, 0, hand(space(-0.49, 1.05, -0.02), 'grip'), 9),
          stance(0, 180, hand(space(-0.43, 1.05, 0.015), 'grip'), 9)
        )
      : pose('decline', 0.85, stance(-0.92, 0, hand(space(-0.75, 1.38, -0.38), 'open'), 0, 32), right);
  return {
    format: '1',
    id: 'internal_prematch_acknowledgment',
    name: 'Pre-match acknowledgment',
    category: 'strike',
    status: 'draft',
    rules: { stamina: 0, momentum: 0, foe: ['standing'], foeHealthMax: 100, myStaminaMin: 0, power: 0 },
    results: [
      {
        id: 'hit',
        impact: null,
        heldPose: null,
        attackerEnds: 'standing',
        defenderEnds: 'standing',
        poses: [
          pose('ready', 0, left, right),
          pose('offer', 0.4, left, stance(0, 180, offer)),
          meeting,
          { ...meeting, id: 'read', seconds: 1.14 },
          pose('ready_again', 1.57, left, right),
        ],
        contacts: [],
        props: [],
      },
    ],
    sizeOverrides: [],
  };
}

async function showOpeningAcknowledgment(
  stage: MoveStage,
  attacker: CombatUnit | undefined,
  target: CombatUnit | undefined,
  choice: OpeningAcknowledgment
): Promise<boolean> {
  if (!attacker?.spatialContinuity || !target?.spatialContinuity || !attacker.sprite || !target.sprite) return false;
  const file = acknowledgmentFile(choice);
  return stage.play({
    attacker,
    target,
    move: matchSpec(file),
    internalFile: file,
    outcome: 'land',
    impactDamage: 0,
    onImpact: () => {},
  });
}

export function startMatch(
  bout: BellBout & { stage: MoveStage; players: CombatUnit[]; rivals: CombatUnit[] },
  choice?: OpeningAcknowledgment
): void {
  const match = bout.match;
  const token = bout.matchToken;
  const data = gameState.data;
  ringBellWhenReady(
    bout,
    choice &&
      (async () => {
        const played = await showOpeningAcknowledgment(bout.stage, bout.players[0], bout.rivals[0], choice);
        if (
          played &&
          choice === 'respect' &&
          data.gym &&
          data === gameState.data &&
          bout.players.length === 1 &&
          bout.rivals.length === 1 &&
          matchStillCurrent(bout, match, token)
        )
          rememberOpeningRespect(token);
        return played;
      })
  );
}
