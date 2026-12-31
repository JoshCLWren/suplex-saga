/** Experimental game-skeleton adapter. Only caller-supplied bones and rotations are adjustable. */
import type { Anchors, Controls, Point3 } from '../../src/choreography/contactSolver';
import { about, length } from '../../src/data/moveFile/vec';
import type { Skeleton } from '../../src/scenes/three/fromFile/skeleton';
export interface BoneControl {
  id: string;
  skeleton: Skeleton;
  bone: string;
  /** World axes; applied in declared order from a freshly reposed baseline. */
  axis: Point3;
}
export interface AnchorReader {
  id: string;
  read: () => Point3 | undefined;
}
export function skeletonEvaluator(
  repose: (controls: Controls) => void,
  bindings: readonly BoneControl[],
  readers: readonly AnchorReader[]
) {
  if (
    new Set(bindings.map((b) => b.id)).size !== bindings.length ||
    new Set(readers.map((r) => r.id)).size !== readers.length
  )
    throw Error('Duplicate skeleton adapter binding or anchor');
  for (const b of bindings) {
    if (!b.skeleton.has(b.bone) || !b.axis.every(Number.isFinite) || length(b.axis) < 1e-9)
      throw Error('Unavailable bone or axis: ' + b.id);
  }
  return (controls: Controls): Anchors => {
    repose(controls);
    for (const b of bindings) {
      const degrees = controls.get(b.id);
      if (degrees === undefined || !Number.isFinite(degrees)) throw Error('Missing rotation ' + b.id);
      b.skeleton.turnBone(b.bone, about(b.axis, degrees));
    }
    const anchors = new Map<string, Point3>();
    for (const r of readers) {
      const point = r.read();
      if (point) anchors.set(r.id, point);
    }
    return anchors;
  };
}
