import type { Move, Result } from '../../src/data/moveFile/move';
import { momentAt, type Size } from '../../src/data/moveFile/sample';
import type { Vec } from '../../src/data/moveFile/vec';
import { poseMen, type Men } from '../../src/scenes/three/fromFile/pose';

const BONES = [
  'pelvis',
  'Head',
  'hand_l',
  'hand_r',
  'foot_l',
  'foot_r',
  'ball_l',
  'ball_r',
  'lowerarm_l',
  'lowerarm_r',
  'calf_l',
  'calf_r',
];
export function posedBounds(men: Men): Vec[] {
  return (['attacker', 'defender'] as const).flatMap((who) =>
    BONES.filter((bone) => men[who].has(bone)).map((bone) => men[who].at(bone))
  );
}
/** One set of bounds per result across keys and segment midpoints, keeping playback framing stable. */
export function resultBounds(men: Men, move: Move, result: Result, sizes: [Size, Size]): Vec[] {
  const points: Vec[] = [];
  for (const [i, p] of result.poses.entries()) {
    const times = [p.seconds];
    const next = result.poses[i + 1];
    if (next) times.push((p.seconds + next.seconds) / 2);
    for (const time of times) {
      poseMen(men, momentAt(move, result, time, ...sizes), move.category);
      points.push(...posedBounds(men));
    }
  }
  return points;
}
