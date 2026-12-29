/** A stand-in skeleton, bound like the models: facing +x, arms out to the sides, hands palm down. */
import { add, type Quat, scale, times, turn, type Vec } from '../../src/data/moveFile/vec';
import { type Maths, type Node, Skeleton } from '../../src/scenes/three/fromFile/skeleton';

class Turning {
  x = 0;
  y = 0;
  z = 0;
  w = 1;
  set(x: number, y: number, z: number, w: number): this {
    [this.x, this.y, this.z, this.w] = [x, y, z, w];
    return this;
  }
  get value(): Quat {
    return [this.x, this.y, this.z, this.w];
  }
}

class Point implements Node {
  isBone = true;
  parent: Point | null = null;
  quaternion = new Turning();
  private offset: Vec = [0, 0, 0];
  private children: Point[] = [];
  position = { set: (x: number, y: number, z: number) => (this.offset = [x, y, z]) };

  constructor(
    public name = '',
    at: Vec = [0, 0, 0]
  ) {
    this.offset = at;
  }
  private world(): { turn: Quat; at: Vec } {
    const above = this.parent?.world() ?? { turn: [0, 0, 0, 1] as const, at: [0, 0, 0] as const };
    return { turn: times(above.turn, this.quaternion.value), at: add(above.at, turn(above.turn, this.offset)) };
  }
  get matrixWorld() {
    const elements = Array.from({ length: 16 }, () => 0);
    elements.splice(12, 3, ...this.world().at);
    return { elements };
  }
  getWorldQuaternion(into: Turning): Turning {
    return into.set(...this.world().turn);
  }
  updateWorldMatrix(): void {}
  updateMatrixWorld(): void {}
  traverse(visit: (node: Node) => void): void {
    visit(this);
    for (const child of this.children) child.traverse(visit);
  }
  add(child: Node): void {
    if (!(child instanceof Point)) return;
    child.parent = this;
    this.children.push(child);
  }
}

const maths: Maths = {
  Group: class extends Point {
    override isBone = false;
  },
  Quaternion: Turning,
};

/** `size` 1 is the reference man. */
export function rig(size = 1): Skeleton {
  const places = new Map<string, Vec>();
  const points = new Map<string, Point>();
  const bone = (name: string, parent: string | null, at: Vec) => {
    const here = scale(at, size);
    const from = parent ? places.get(parent)! : ([0, 0, 0] as const);
    const point = new Point(name, [here[0] - from[0], here[1] - from[1], here[2] - from[2]]);
    if (parent) points.get(parent)!.add(point);
    places.set(name, here);
    points.set(name, point);
  };
  bone('root', null, [0, 0, 0]);
  bone('pelvis', 'root', [0, 0.95, 0]);
  bone('spine_01', 'pelvis', [0, 1.08, 0]);
  bone('spine_02', 'spine_01', [0, 1.22, 0]);
  bone('spine_03', 'spine_02', [0, 1.36, 0]);
  bone('neck_01', 'spine_03', [0, 1.52, 0]);
  bone('Head', 'neck_01', [0, 1.66, 0]);
  for (const [s, z] of [
    ['l', -1],
    ['r', 1],
  ] as const) {
    bone(`upperarm_${s}`, 'spine_03', [0, 1.44, 0.19 * z]);
    bone(`lowerarm_${s}`, `upperarm_${s}`, [0, 1.44, 0.48 * z]);
    bone(`hand_${s}`, `lowerarm_${s}`, [0, 1.44, 0.74 * z]);
    bone(`middle_01_${s}`, `hand_${s}`, [0, 1.44, 0.83 * z]);
    bone(`middle_02_${s}`, `middle_01_${s}`, [0, 1.44, 0.86 * z]);
    bone(`thigh_${s}`, 'pelvis', [0, 0.92, 0.1 * z]);
    bone(`calf_${s}`, `thigh_${s}`, [0, 0.5, 0.1 * z]);
    bone(`foot_${s}`, `calf_${s}`, [0, 0.08, 0.1 * z]);
    bone(`ball_${s}`, `foot_${s}`, [0.14, 0.02, 0.1 * z]);
  }
  return new Skeleton(maths, points.get('root')!);
}
