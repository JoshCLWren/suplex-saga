import type { Move, Result } from '../../src/data/moveFile/move';
import { momentAt, type Size } from '../../src/data/moveFile/sample';
import type { Vec } from '../../src/data/moveFile/vec';
import { poseMen, type Men } from '../../src/scenes/three/fromFile/pose';
import type { Node } from '../../src/scenes/three/fromFile/skeleton';

interface Point {
  x: number;
  y: number;
  z: number;
}
interface Box {
  min: Point;
  max: Point;
  setFromObject(object: Node, precise: boolean): Box;
  isEmpty(): boolean;
}
interface BoxMaths {
  Box3: new () => Box;
}
const hasBox = (value: unknown): value is BoxMaths =>
  typeof value === 'object' && value !== null && typeof Reflect.get(value, 'Box3') === 'function';

export type Measure = (men: Men) => Vec[];
/** Use actual CPU-skinned mesh vertices (Three r170 getVertexPosition), not joint centres or bind-pose boxes. */
export function meshMeasure(three: unknown): Measure {
  if (!hasBox(three)) throw new Error('Three could not measure rendered models');
  const box = new three.Box3();
  return (men) => {
    const points: Vec[] = [];
    for (const who of ['attacker', 'defender'] as const) {
      const root = men[who].holder;
      root.updateMatrixWorld(true);
      box.setFromObject(root, true);
      if (box.isEmpty()) continue;
      for (const x of [box.min.x, box.max.x])
        for (const y of [box.min.y, box.max.y])
          for (const z of [box.min.z, box.max.z]) {
            if ([x, y, z].every(Number.isFinite)) points.push([x, y, z]);
          }
    }
    return points;
  };
}
/** Keep one conservative envelope for the full result, sampling turns/lifts between authored keys too.
 * The exact current rendered frame is measured every draw and can expand this envelope, including loose limbs.
 */
export function resultBounds(men: Men, move: Move, result: Result, sizes: [Size, Size], measure: Measure): Vec[] {
  const bounds = new Envelope();
  for (const [i, p] of result.poses.entries()) {
    const times = [p.seconds];
    const next = result.poses[i + 1];
    if (next) for (let j = 1; j < 4; j++) times.push(p.seconds + ((next.seconds - p.seconds) * j) / 4);
    for (const time of times) {
      poseMen(men, momentAt(move, result, time, ...sizes), move.category);
      bounds.include(measure(men));
    }
  }
  return bounds.corners();
}
/** Constant-size union, monotonic until loading a different move or roster. */
export class Envelope {
  private min: Vec = [Infinity, Infinity, Infinity];
  private max: Vec = [-Infinity, -Infinity, -Infinity];
  include(points: readonly Vec[]): void {
    for (const p of points) {
      this.min = [Math.min(this.min[0], p[0]), Math.min(this.min[1], p[1]), Math.min(this.min[2], p[2])];
      this.max = [Math.max(this.max[0], p[0]), Math.max(this.max[1], p[1]), Math.max(this.max[2], p[2])];
    }
  }
  corners(): Vec[] {
    if (!Number.isFinite(this.min[0])) return [];
    const points: Vec[] = [];
    for (const x of [this.min[0], this.max[0]])
      for (const y of [this.min[1], this.max[1]]) for (const z of [this.min[2], this.max[2]]) points.push([x, y, z]);
    return points;
  }
}
