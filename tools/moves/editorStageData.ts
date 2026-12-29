export { propAt } from '../../src/scenes/three/fromFile/propPose';
import type { Move, Result } from '../../src/data/moveFile/move';
import { ringAt } from '../../src/scenes/three/fromFile/limbs';
import { cornerX } from '../../src/scenes/three/fromFile/pose';

type Times = Pick<Result, 'poses'>;
export function neighbours(result: Times, seconds: number) {
  let before: number | undefined, after: number | undefined;
  for (const pose of result.poses) {
    if (pose.seconds < seconds) before = pose.seconds;
    if (pose.seconds > seconds) {
      after = pose.seconds;
      break;
    }
  }
  return { before, after };
}
export function ringLayout() {
  // Match the runtime hand/foot targets: each rope passes through its own anchor point.
  const near = ringAt('near_top_rope', 0)[0],
    far = ringAt('far_top_rope', 0)[0];
  const left = ringAt('left_top_rope', 0)[2],
    right = ringAt('right_top_rope', 0)[2];
  const rows = ['near_top_rope', 'near_middle_rope'].map((key) => ringAt(key, 0)[1]);
  return { near, far, left, right, rows, postHeight: ringAt('corner_post', 0)[1] };
}
export function previousResult(before: Move | undefined, current: Move, result: Result) {
  return before?.id === current.id ? before.results.find((r) => r.id === result.id && r.poses.length) : undefined;
}

/** The file poser uses a nearer, centred active corner, separate from the perimeter rope diagram. */
export function activeCorner(category: Move['category']) {
  const x = cornerX(category);
  return { post: ringAt('corner_post', x), pad: ringAt('top_turnbuckle', x) };
}
