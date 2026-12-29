/** The few things posing needs from a loaded model, and the bones it moves. three.js itself comes from a CDN. */
import { add, length, mix, type Quat, sub, times, unit, type Vec } from '../../../data/moveFile/vec';

interface Turning {
  x: number;
  y: number;
  z: number;
  w: number;
  set(x: number, y: number, z: number, w: number): unknown;
}
export interface Node {
  name: string;
  isBone?: boolean;
  isMesh?: boolean;
  frustumCulled?: boolean;
  parent: Node | null;
  position: { set(x: number, y: number, z: number): unknown };
  quaternion: Turning;
  matrixWorld: { elements: ArrayLike<number> };
  getWorldQuaternion(into: Turning): Turning;
  updateWorldMatrix(parents: boolean, children: boolean): void;
  updateMatrixWorld(force: boolean): void;
  traverse(visit: (node: Node) => void): void;
  add(child: Node): unknown;
}
export interface Maths {
  Group: new () => Node;
  Quaternion: new () => Turning;
}

const inverse = ([x, y, z, w]: Quat): Quat => [-x, -y, -z, w];

export class Skeleton {
  readonly holder: Node;
  private bones = new Map<string, Node>();
  private rest = new Map<Node, Quat>();
  private bind = new Map<string, Quat>();
  private restAt = new Map<string, Vec>();

  /** `root` is a man as loaded: in his bind pose, facing +x, his own right towards +z. */
  constructor(
    private three: Maths,
    root: Node
  ) {
    this.holder = new three.Group();
    this.holder.add(root);
    this.holder.updateMatrixWorld(true);
    root.traverse((node) => {
      if (node.isMesh) node.frustumCulled = false;
      if (!node.isBone) return;
      const { x, y, z, w } = node.quaternion;
      this.bones.set(node.name, node);
      this.rest.set(node, [x, y, z, w]);
    });
    for (const name of this.bones.keys()) {
      this.bind.set(name, this.turnOf(name));
      this.restAt.set(name, this.at(name));
    }
  }

  /** Back to the bind pose, standing at the origin. */
  reset(): void {
    for (const [bone, [x, y, z, w]] of this.rest) bone.quaternion.set(x, y, z, w);
    this.holder.quaternion.set(0, 0, 0, 1);
    this.holder.position.set(0, 0, 0);
    this.holder.updateMatrixWorld(true);
  }

  private bone(name: string): Node {
    const bone = this.bones.get(name);
    if (!bone) throw new Error(`model has no bone ${name}`);
    return bone;
  }

  at(name: string): Vec {
    const e = this.bone(name).matrixWorld.elements;
    return [e[12], e[13], e[14]];
  }

  between(a: string, b: string): Vec {
    return mix(this.at(a), this.at(b), 0.5);
  }

  /** Where a bone was in the bind pose. */
  stood(name: string): Vec {
    return this.restAt.get(name) ?? [0, 0, 0];
  }

  span(a: string, b: string): number {
    return length(sub(this.stood(b), this.stood(a)));
  }

  private turnOf(name: string): Quat {
    const { x, y, z, w } = this.bone(name).getWorldQuaternion(new this.three.Quaternion());
    return [x, y, z, w];
  }

  /** How a bone has turned in the world since the bind pose. */
  turned(name: string): Quat {
    return times(this.turnOf(name), inverse(this.bind.get(name) ?? [0, 0, 0, 1]));
  }

  /** Turns a bone, and all below it, by a turn given in world axes. */
  turnBone(name: string, by: Quat): void {
    const bone = this.bone(name);
    const parent = bone.parent!.getWorldQuaternion(new this.three.Quaternion());
    const above: Quat = [parent.x, parent.y, parent.z, parent.w];
    const local = times(inverse(above), times(by, this.turnOf(name)));
    bone.quaternion.set(...local);
    bone.updateWorldMatrix(false, true);
  }

  /** Sets a bone to a world turn measured from the bind pose. */
  setTurned(name: string, turned: Quat): void {
    this.turnBone(name, times(turned, inverse(this.turned(name))));
  }

  /** Turns `name` so the line to `child` points from where it is at `towards`. */
  aim(name: string, child: string, towards: Vec): void {
    const now = unit(sub(this.at(child), this.at(name)));
    const want = unit(sub(towards, this.at(name)));
    const x = now[1] * want[2] - now[2] * want[1];
    const y = now[2] * want[0] - now[0] * want[2];
    const z = now[0] * want[1] - now[1] * want[0];
    const w = 1 + now[0] * want[0] + now[1] * want[1] + now[2] * want[2];
    const l = Math.hypot(x, y, z, w);
    if (l > 1e-6) this.turnBone(name, [x / l, y / l, z / l, w / l]);
  }

  /** Stands the whole man with a turn, then moves him so his hips are at `hips`. */
  stand(turn: Quat, hips: Vec): void {
    this.holder.quaternion.set(...turn);
    this.holder.updateMatrixWorld(true);
    this.holder.position.set(...sub(hips, this.at('pelvis')));
    this.holder.updateMatrixWorld(true);
  }

  height(): number {
    return add(this.stood('Head'), [0, 0.14, 0])[1];
  }
}
