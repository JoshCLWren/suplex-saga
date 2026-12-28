// Three is loaded at runtime. Keep the exported skeleton and mixer, including authored pair spacing.
/* eslint-disable @typescript-eslint/no-explicit-any */
import type { CombatUnit } from '../battle/types';

export function ringPose(unit: Pick<CombatUnit, 'down' | 'stance' | 'ko'>) {
  if (unit.down || unit.ko || unit.stance === 'down') return 'down';
  return unit.stance === 'back' ? 'back' : 'up';
}
export type RingPose = ReturnType<typeof ringPose>;

type Point = { x: number; y: number; z: number };

export interface Placement {
  x: number;
  z: number;
  y?: number;
  direction: number;
}

/** Use the actual side after a throw. A single rigid transform preserves every authored contact. */
export function placePair(from: Point[], samples: Point[], grounded: boolean): Placement {
  const direction = from[0].x <= from[1].x ? 1 : -1;
  function offset(axis: 'x' | 'z') {
    const values = samples.map((p) => direction * p[axis]);
    const lo = Math.min(...values);
    const hi = Math.max(...values);
    const anchor = grounded ? from[1][axis] - values[1] : (from[0][axis] + from[1][axis] - values[0] - values[1]) / 2;
    // Keep space for head and feet, even for throws that travel past the attacker.
    const limit = axis === 'x' ? 1.65 : 1.45;
    if (hi - lo > limit * 2) return -(hi + lo) / 2;
    return Math.max(-limit - lo, Math.min(limit - hi, anchor));
  }
  return { direction, x: offset('x'), z: offset('z') };
}

export class WrestlerMotion {
  private readonly pelvis: any;
  private readonly rig: any;
  private readonly joints: any[] = [];
  private readonly bindPose: ReturnType<WrestlerMotion['pose']>;
  private blend?: (weight: number) => void;
  private onComplete?: () => void;
  private start = 0;
  private floor = 0;
  private lead = 0;
  private action: any;
  private offset = 0;
  private speed = 1;
  private end = 0;
  private resting: RingPose | 'move' = 'move';
  private facing = 0;

  constructor(
    private root: any,
    private mixer: any,
    private clips: any,
    private three: any
  ) {
    this.pelvis = root.getObjectByName('pelvis');
    this.rig = root.getObjectByName('Wrestler_A');
    root.traverse((node: any) => {
      if (node.isBone || node === this.rig) this.joints.push(node);
    });
    this.bindPose = this.pose();
  }

  position(): Point {
    return this.pelvis.getWorldPosition(new this.three.Vector3());
  }

  // Capture local joints but express the armature in world space so a mirror never flips a live pose.
  private pose() {
    return this.joints.map((node) => ({
      node,
      p: node.position.clone(),
      q: node.quaternion.clone(),
      scale: node.scale.clone(),
    }));
  }

  private sample(time: number) {
    this.action.time = this.end === Infinity ? time % this.action.getClip().duration : time;
    this.mixer.update(0);
  }

  prepare(clip: any, offset = 0, end = clip.duration) {
    this.onComplete = undefined;
    this.resting = 'move';
    const previous = this.pose();
    const origin = this.position();
    const world = previous.find((j) => j.node === this.rig)!;
    world.p.applyQuaternion(this.root.quaternion).add(this.root.position);
    world.q.premultiply(this.root.quaternion);
    this.mixer.stopAllAction();
    // Exported clips omit constant channels. A manually blended or interrupted pose must
    // never become the next action's bind transform, especially during ringside travel.
    for (const { node, p, q, scale } of this.bindPose) {
      node.position.copy(p);
      node.quaternion.copy(q);
      node.scale.copy(scale);
    }
    this.action = this.mixer.clipAction(clip).reset();
    this.action.setLoop(this.three.LoopOnce, 1);
    this.action.clampWhenFinished = true;
    this.action.play();
    this.offset = offset;
    this.speed = 1;
    this.end = end;
    this.root.position.set(0, 0, 0);
    this.root.rotation.set(0, 0, 0);
    this.sample(this.end);
    const last = this.position();
    this.sample(offset);
    const first = this.position();
    const target = this.pose();
    return {
      first,
      last,
      start: (placement: Placement, now: number, lead: number) => {
        const { x, y = 0, z, direction } = placement;
        this.root.position.set(x, y, z);
        this.floor = y;
        this.root.rotation.y = direction === 1 ? 0 : Math.PI;
        // Convert the old world pose to the incoming wrapper's local space.
        const old = previous.find((j) => j.node === this.rig)!;
        const inverse = this.root.quaternion.clone().invert();
        old.p.sub(this.root.position).applyQuaternion(inverse);
        old.q.premultiply(inverse);
        this.start = now;
        this.lead = lead;
        this.blend = (weight) => {
          target.forEach(({ node, p, q, scale }, i) => {
            node.position.lerpVectors(previous[i].p, p, weight);
            node.quaternion.slerpQuaternions(previous[i].q, q, weight);
            node.scale.lerpVectors(previous[i].scale, scale, weight);
          });
          const at = this.position();
          // Rotating a prone rig around its origin would swing the hips in an arc.
          const goal = new this.three.Vector3()
            .copy(origin)
            .lerp(
              new this.three.Vector3(direction * first.x, first.y, direction * first.z).add(this.root.position),
              weight
            );
          this.rig.position.add(goal.sub(at).applyQuaternion(inverse));
        };
        this.tick(now);
      },
    };
  }

  settle(state: RingPose, side: number, now: number, floor = 0, initial = false) {
    const down = state === 'down';
    const direction = state === 'back' ? -side : side;
    if (this.resting === state && (down || this.facing === direction)) return;
    this.facing = direction;
    const at = this.position();
    const low = at.y - floor < 0.48;
    if (down && low) {
      this.resting = 'down';
      this.onComplete = undefined;
      this.blend = undefined;
      this.end = this.action.time;
      return;
    }
    const rise = !down && low && !initial;
    const clip = down ? this.clips.Death01 : rise ? this.clips.Roll : this.clips.Idle_Loop;
    const pose = this.prepare(clip, rise ? 20 / 30 : 0);
    pose.start(
      { direction, y: floor, x: at.x - direction * pose.first.x, z: at.z - direction * pose.first.z },
      now,
      initial ? 0 : 180
    );
    this.resting = state;
    if (rise) {
      // Re-read the current floor after travel ends. Return-to-ring can begin during Roll.
      this.onComplete = () => {
        this.onComplete = undefined;
        this.resting = 'move';
      };
    } else if (down) {
      this.speed = 3.5;
    } else {
      this.action.setLoop(this.three.LoopRepeat, Infinity);
      this.end = Infinity;
    }
  }

  // Put an event clip at the current hip position. It can then travel with the existing throw path.
  event(clip: any, direction: number, now: number, floor: number, lead: number, speed = 1) {
    const at = this.position();
    const pose = this.prepare(clip);
    pose.start(
      { direction, x: at.x - direction * pose.first.x, y: floor, z: at.z - direction * pose.first.z },
      now,
      lead
    );
    this.speed = speed;
  }

  release(now: number): number {
    this.offset = this.end;
    this.start = now;
    this.lead = 0;
    this.end = this.action.getClip().duration;
    return (this.end - this.offset) * 1000;
  }

  tick(now: number) {
    const elapsed = now - this.start;
    if (this.blend) {
      const t = this.lead ? Math.min(1, Math.max(0, elapsed / this.lead)) : 1;
      this.blend(t * t * (3 - 2 * t));
      if (t === 1) this.blend = undefined;
    }
    if (!this.blend) {
      const time = Math.min(this.end, this.offset + (Math.max(0, elapsed - this.lead) * this.speed) / 1000);
      this.sample(time);
      if (this.action.getClip() === this.clips.Death01) {
        this.root.position.y = this.floor + 0.093 * Math.min(1, time / 1.2);
      }
      if (time === this.end) this.onComplete?.();
    }
  }
}
