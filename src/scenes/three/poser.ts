// Bends a model's skeleton into a pose: each limb bone is turned until it points where the pose says.
/* eslint-disable @typescript-eslint/no-explicit-any */
import type { Dir, Limb, Pose } from './poses';

/** Turned a little to the viewer, so a man facing right is not a flat cut-out. */
const YAW = 62;
/** How far the head turns back to the man in front of him, as a share of the body's turn. */
const WATCH = 0.4;
/** Ball of the foot above the mat when standing. */
const SOLE = 0.02;
/** How thick a lying man is, from bone to mat. */
const BODY_DEPTH = 0.12;

/** How far each finger joint bends in a fist, degrees. The thumb folds less. */
const CURL = 82;
const THUMB_CURL = 40;

const LIMBS = [
  ['armL', 'upperarm_l', 'lowerarm_l', 'hand_l', 1],
  ['armR', 'upperarm_r', 'lowerarm_r', 'hand_r', -1],
  ['legL', 'thigh_l', 'calf_l', 'foot_l', 1],
  ['legR', 'thigh_r', 'calf_r', 'foot_r', -1],
] as const;

const rad = (deg: number) => (deg * Math.PI) / 180;

export class Poser {
  private bones = new Map<string, any>();
  private rest = new Map<any, any>();

  /**
   * `root` is the man as loaded, standing in his bind pose and facing +X, so his own left is -Z.
   * `holder` is an empty group around him that this turns to face the right of the ring.
   */
  constructor(
    private THREE: any,
    root: any,
    readonly holder: any
  ) {
    holder.add(root);
    root.traverse((o: any) => {
      if (!o.isBone) return;
      this.bones.set(o.name, o);
      this.rest.set(o, o.quaternion.clone());
    });
  }

  /** Where a bone is, in metres: right, up, toward the viewer. */
  at(name: string): any {
    return this.bones.get(name).getWorldPosition(new this.THREE.Vector3());
  }

  /** Turns `bone` so that the line to `child` runs along `want`, a world direction. */
  private aim(bone: string, child: string, want: any): void {
    const { THREE } = this;
    const b = this.bones.get(bone);
    if (!b || !this.bones.get(child)) return;
    const now = this.at(child).sub(this.at(bone)).normalize();
    const turn = new THREE.Quaternion().setFromUnitVectors(now, want.clone().normalize());
    this.turnWorld(b, turn);
  }

  private turnWorld(bone: any, turn: any): void {
    const { THREE } = this;
    const world = bone.getWorldQuaternion(new THREE.Quaternion());
    const parent = bone.parent.getWorldQuaternion(new THREE.Quaternion());
    bone.quaternion.copy(parent.invert().multiply(turn).multiply(world));
    bone.updateWorldMatrix(false, true);
  }

  /** Folds his fingers into the palm. Done while he is still in the bind pose, palms down. */
  private makeFists(): void {
    const { THREE } = this;
    for (const [name, bone] of this.bones) {
      const finger = /^(index|middle|ring|pinky|thumb)_0[123]_([lr])$/.exec(name);
      if (!finger) continue;
      const side = finger[2] === 'l' ? 1 : -1;
      const thumb = finger[1] === 'thumb';
      const axis = new THREE.Vector3(1, 0, 0);
      // parents first, as the skeleton was walked, so each joint adds to the one before
      this.turnWorld(bone, new THREE.Quaternion().setFromAxisAngle(axis, rad(-side * (thumb ? THUMB_CURL : CURL))));
    }
  }

  apply(pose: Pose): void {
    const { THREE, holder } = this;
    for (const [bone, q] of this.rest) bone.quaternion.copy(q);
    holder.position.set(0, 0, 0);
    holder.quaternion.identity();
    holder.updateMatrixWorld(true);
    if (pose.fist) this.makeFists();
    // the pose is built facing +X, then the whole man is turned and toppled
    const dir = ([fwd, up, out]: Dir, side: number) => new THREE.Vector3(fwd, up, -out * side);
    const across = new THREE.Vector3(0, 0, 1);
    if (pose.lean) {
      const spine = this.bones.get('spine_01');
      if (spine) this.turnWorld(spine, new THREE.Quaternion().setFromAxisAngle(across, rad(-pose.lean)));
    }
    const head = this.bones.get('Head');
    if (head)
      this.turnWorld(head, new THREE.Quaternion().setFromAxisAngle(across, rad(pose.lean * 0.6 - (pose.nod ?? 0))));
    if (head && !pose.roll && (pose.yaw ?? YAW) > 0) {
      const back = rad((pose.yaw ?? YAW) * WATCH);
      this.turnWorld(head, new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), back));
    }
    if (!pose.seen) this.limbs(pose, dir);
    // topple about the line across the ring's depth, then turn him to face right
    const yaw = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rad(-(pose.yaw ?? YAW)));
    const roll = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), rad(pose.roll ?? 0));
    holder.quaternion.copy(roll.multiply(yaw));
    holder.updateMatrixWorld(true);
    if (pose.tilt) {
      const spine = this.bones.get('spine_01');
      const toRight = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), rad(-pose.tilt));
      if (spine) this.turnWorld(spine, toRight);
    }
    // a pose copied from a painting points where it is seen to point, however his body is turned
    if (pose.seen) this.limbs(pose, ([x, y, z]: Dir) => new THREE.Vector3(x, y, z));
    this.ground(pose);
  }

  private limbs(pose: Pose, dir: (d: Dir, side: number) => any): void {
    for (const [key, upper, lower, end, side] of LIMBS) {
      const [first, second]: Limb = pose[key];
      this.aim(upper, lower, dir(first, side));
      this.aim(lower, end, dir(second, side));
    }
  }

  /** Stands his lowest point on the mat, centred on his hips. */
  private ground(pose: Pose): void {
    const lying = Math.abs(pose.roll ?? 0) > 45;
    let low = Infinity;
    for (const name of this.bones.keys()) low = Math.min(low, this.at(name).y);
    const hips = this.bones.has('pelvis') ? this.at('pelvis') : new this.THREE.Vector3();
    const middle =
      lying && this.bones.has('Head') && this.bones.has('foot_l')
        ? (this.at('Head').x + this.at('foot_l').x) / 2
        : hips.x;
    this.holder.position.set(-middle, (lying ? BODY_DEPTH : SOLE) - low + (pose.lift ?? 0), -hips.z);
    this.holder.updateMatrixWorld(true);
  }
}
