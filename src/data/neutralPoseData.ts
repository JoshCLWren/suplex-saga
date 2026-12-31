import raw from '../../poses/neutral.json';
import type { Pose } from '../scenes/three/poses';
import { readNeutralPoses, type NeutralPose } from './neutralPose';

const read = readNeutralPoses(raw);
if (!read.ok) throw new Error(read.problems.join('\n'));

export const neutralPoseData = read.file;
// Neutral support is always grounded, with the same shared relaxed-finger and clavicle solver.
const support = (data: NeutralPose): Pose => ({ ...data, planted: true, relaxedHands: true });
export const neutralSupport = {
  stand: support(neutralPoseData.stand),
  idle: support(neutralPoseData.idle),
  exhausted: support(neutralPoseData.exhausted),
};
