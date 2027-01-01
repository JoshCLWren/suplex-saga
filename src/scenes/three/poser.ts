// Bends a model's skeleton into a pose: each limb bone is turned until it points where the pose says.
/* eslint-disable @typescript-eslint/no-explicit-any */
import type { Dir, Limb, Pose } from './poses';
import { bend } from '../../data/moveFile/vec';
import { SoleSurface } from './soleSurface';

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
  private soles?: SoleSurface;
  private skin?: { mesh: any; index: number }[];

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
  private makeFists(curl = CURL): void {
    const { THREE } = this;
    for (const [name, bone] of this.bones) {
      const finger = /^(index|middle|ring|pinky|thumb)_0[123]_([lr])$/.exec(name);
      if (!finger) continue;
      const side = finger[2] === 'l' ? 1 : -1;
      const thumb = finger[1] === 'thumb';
      const axis = new THREE.Vector3(1, 0, 0);
      // parents first, as the skeleton was walked, so each joint adds to the one before
      this.turnWorld(
        bone,
        new THREE.Quaternion().setFromAxisAngle(axis, rad(-side * (thumb ? (curl * THUMB_CURL) / CURL : curl)))
      );
    }
  }

  apply(pose: Pose): void {
    const { THREE, holder } = this;
    for (const [bone, q] of this.rest) bone.quaternion.copy(q);
    holder.position.set(0, 0, 0);
    holder.quaternion.identity();
    holder.updateMatrixWorld(true);
    if (pose.fist) this.makeFists();
    else if (pose.relaxedHands) this.makeFists(28);
    const feet = pose.planted ? this.feetAtBind() : undefined;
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
      const back = rad((pose.yaw ?? YAW) * (pose.headWatch ?? WATCH));
      this.turnWorld(head, new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), back));
    }
    if (pose.planted) {
      // A few degrees of clavicle retraction opens the chest without shrugging the shoulders.
      for (const [name, sign] of [
        ['clavicle_l', 1],
        ['clavicle_r', -1],
      ] as const) {
        const clavicle = this.bones.get(name);
        if (clavicle)
          this.turnWorld(clavicle, new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rad(sign * 5)));
      }
    }
    if (!pose.seen) this.limbs(pose, dir);
    if (feet) this.plantFeet(feet);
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

  private feetAtBind() {
    this.soles ??= new SoleSurface(this.holder);
    return (['l', 'r'] as const).map((side) => {
      const ankle = this.at('foot_' + side);
      return {
        side,
        rotation: this.bones.get('foot_' + side).getWorldQuaternion(new this.THREE.Quaternion()),
        offset: (this.soles?.low(side) ?? 0) - ankle.y,
      };
    });
  }

  /** Hold the desired stance X/Z while re-solving both knees to equal real sole height.
   * Restore bind foot orientation before yaw: shin bend may not pitch the boot. */
  private plantFeet(feet: ReturnType<Poser['feetAtBind']>): void {
    const { THREE } = this;
    const legs = feet.map((foot) => {
      const upper = 'thigh_' + foot.side;
      const lower = 'calf_' + foot.side;
      const end = 'foot_' + foot.side;
      const hip = this.at(upper);
      const knee = this.at(lower);
      const ankle = this.at(end);
      const a = hip.distanceTo(knee);
      const b = knee.distanceTo(ankle);
      const horizontal = Math.hypot(hip.x - ankle.x, hip.z - ankle.z);
      const reach = (a + b) * 0.985;
      const floor = hip.y - Math.sqrt(Math.max(0, reach * reach - horizontal * horizontal)) + foot.offset;
      return { ...foot, upper, lower, end, hip, ankle, a, b, floor };
    });
    const floor = Math.max(...legs.map((leg) => leg.floor));
    for (const l of legs) {
      const target = new THREE.Vector3(l.ankle.x, floor - l.offset, l.ankle.z);
      const { joint, end } = bend([l.hip.x, l.hip.y, l.hip.z], [target.x, target.y, target.z], l.a, l.b, [1, 0, 0]);
      this.aim(l.upper, l.lower, new THREE.Vector3(...joint).sub(l.hip));
      this.aim(l.lower, l.end, new THREE.Vector3(...end).sub(this.at(l.lower)));
      const bone = this.bones.get(l.end);
      const current = bone.getWorldQuaternion(new THREE.Quaternion());
      this.turnWorld(bone, l.rotation.clone().multiply(current.invert()));
    }
  }

  /** Stands his lowest point on the mat, centred on his hips. */
  private skinLow(): number | undefined {
    if (!this.skin) {
      this.skin = [];
      this.holder.traverseVisible((node: any) => {
        if (!node.isSkinnedMesh) return;
        const count = node.geometry.getAttribute('position')?.count ?? 0;
        for (let index = 0; index < count; index += 3) this.skin!.push({ mesh: node, index });
      });
    }
    let low = Infinity;
    const vertex = new this.THREE.Vector3();
    for (const entry of this.skin) {
      entry.mesh.getVertexPosition(entry.index, vertex).applyMatrix4(entry.mesh.matrixWorld);
      low = Math.min(low, vertex.y);
    }
    return Number.isFinite(low) ? low : undefined;
  }

  private ground(pose: Pose): void {
    const lying = Math.abs(pose.roll ?? 0) > 45;
    let low = Infinity;
    for (const name of this.bones.keys()) low = Math.min(low, this.at(name).y);
    const hips = this.bones.has('pelvis') ? this.at('pelvis') : new this.THREE.Vector3();
    const middle =
      lying && this.bones.has('Head') && this.bones.has('foot_l')
        ? (this.at('Head').x + this.at('foot_l').x) / 2
        : hips.x;
    const sole = pose.planted ? this.soles?.low() : undefined;
    // Lying poses ground on the actual skinned surface, not the lowest joint plus a guessed
    // body depth: a bent knee or planted hand otherwise lifts the whole torso off the mat.
    const skin = lying && !pose.lift ? this.skinLow() : undefined;
    const rise = sole !== undefined ? -sole : skin !== undefined ? -skin : (lying ? BODY_DEPTH : SOLE) - low;
    this.holder.position.set(-middle, rise + (pose.lift ?? 0), -hips.z);
    this.holder.updateMatrixWorld(true);
  }
}
