// The frames the advisory guard check poses. Browser-safe: the renderer shares it.
import { poseFor, type Pose } from '../../src/scenes/three/poses';
import { matchIdlePose, INHALE_TIRED, EXHALE_TIRED } from '../../src/scenes/three/matchIdlePose';
import { neutralSupport } from '../../src/data/neutralPoseData';
import { POSE } from '../../src/systems/paperDoll';
import type { GuardContext } from '../../src/systems/guardValidator';
import { chickenWing, normalGuard, raisedOnPurpose } from '../../tests/support/guardFixtures';

export const MODELS = ['kojiro-sakamoto', 'tane-whakatau', 'lazaro-echevarria'];

export interface Frame {
  name: string;
  pose: Pose;
  context: GuardContext;
  /** Calibrates the envelope: the approved guard. */
  approved?: boolean;
}
const named = (name: string, frame: number, context: GuardContext, approved = false): Frame => ({
  name,
  pose: matchIdlePose(frame) ?? poseFor(frame),
  context,
  approved,
});
const fixture = (name: string, arms: Pick<Pose, 'armL' | 'armR' | 'lean'>, context: GuardContext): Frame => ({
  name,
  pose: { ...neutralSupport.idle, ...arms },
  context,
});

/** Idle and its breathing frames are the approved guard. Get-up frames exist only where the branch has them. */
export function frames(): Frame[] {
  const pose = POSE as Record<string, number>;
  const list: Frame[] = [
    named('idle', POSE.IDLE, 'neutral', true),
    ...[0, 1, 2, 3].map((i) => named(`breath-${i}`, POSE.BREATH + i, 'neutral', true)),
    named('stand', POSE.STAND, 'neutral'),
    named('exhausted', POSE.EXHAUSTED, 'neutral'),
    named('tired-inhale', INHALE_TIRED, 'neutral'),
    named('tired-exhale', EXHALE_TIRED, 'neutral'),
  ];
  for (const [key, frame] of Object.entries(pose).filter(([key]) => key.startsWith('GETUP_'))) {
    // The foot plant and crouch are recovery transitions (a lunge, a crouch), measured but not judged as a guard;
    // the phases before are unknown. The first standing frame after them is the guard and is judged as idle is.
    list.push(named(key.toLowerCase(), frame, /^GETUP_(FOOT|CROUCH)$/.test(key) ? 'recovery' : 'unknown'));
  }
  list.push(fixture('fixture-chicken-wing', chickenWing, 'neutral'));
  list.push(fixture('fixture-normal-guard', normalGuard, 'neutral'));
  list.push(fixture('fixture-raised-on-purpose', raisedOnPurpose, 'strike'));
  return list;
}
