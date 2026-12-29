// One man in the 3D ring: his model, where he stands and which clip he is in.
/* eslint-disable @typescript-eslint/no-explicit-any */
import type { ThreeApi } from './threeLoader';
import { manShadow } from './ring3d';

/** Where the match says a man is. */
export interface ManState {
  uid: string;
  model: string;
  x: number;
  z: number;
  /** 1 faces the right of the ring, -1 the left. */
  face: 1 | -1;
  down: boolean;
}

const RISE_MS = 620;
/** How fast he closes on his spot, per second. */
const FOLLOW = 8;

export class Fighter {
  private root: any;
  private mixer: any;
  private pose: 'idle' | 'down' | 'rise' | 'move' = 'idle';
  private until = 0;
  private hips: any;

  private constructor(
    private THREE: any,
    private clips: Record<string, any>,
    readonly wrapper: any,
    readonly shadow: any
  ) {
    this.root = wrapper.children[0];
    this.mixer = new THREE.AnimationMixer(this.root);
    this.root.traverse((obj: any) => {
      if (!this.hips && obj.isBone && /hips|pelvis/i.test(obj.name)) this.hips = obj;
    });
  }

  static create(api: ThreeApi, clips: Record<string, any>, model: any, state: ManState): Fighter {
    const root = api.clone(model);
    root.traverse((obj: any) => {
      if (obj.isMesh) obj.frustumCulled = false;
    });
    const wrapper = new api.THREE.Group();
    wrapper.add(root);
    const man = new Fighter(api.THREE, clips, wrapper, manShadow(api.THREE));
    man.place(state);
    man.start('Idle_Loop', true);
    return man;
  }

  /** Where his body is now: a clip can carry it well away from the spot he was placed on. */
  body(): { x: number; z: number } {
    return (this.hips ?? this.wrapper).getWorldPosition(new this.THREE.Vector3());
  }

  get busy(): boolean {
    return this.pose === 'move';
  }

  private start(name: string, loop = false): any {
    const clip = this.clips[name];
    if (!clip) return undefined;
    this.mixer.stopAllAction();
    const action = this.mixer.clipAction(clip);
    action.reset();
    action.timeScale = 1;
    action.setLoop(loop ? this.THREE.LoopRepeat : this.THREE.LoopOnce, loop ? Infinity : 1);
    action.clampWhenFinished = true;
    action.play();
    return action;
  }

  private place(state: ManState): void {
    this.wrapper.position.set(state.x, 0, state.z);
    this.wrapper.rotation.set(0, state.face === 1 ? 0 : Math.PI, 0);
  }

  /** Plays one side of a built move from the spot the two share. Returns its length in ms. */
  perform(clip: string, x: number, z: number, turned: boolean, now: number): number {
    const action = this.start(clip);
    if (!action) return 0;
    this.pose = 'move';
    this.wrapper.position.set(x, 0, z);
    this.wrapper.rotation.set(0, turned ? Math.PI : 0, 0);
    const ms = action.getClip().duration * 1000;
    this.until = now + ms;
    return ms;
  }

  update(state: ManState, dt: number, now: number): void {
    if (this.pose === 'move' && now < this.until) {
      this.mixer.update(dt);
    } else {
      this.settle(state, dt, now);
    }
    this.shadow.position.x = this.wrapper.position.x;
    this.shadow.position.z = this.wrapper.position.z;
  }

  private settle(state: ManState, dt: number, now: number): void {
    const ease = Math.min(1, dt * FOLLOW);
    this.wrapper.position.x += (state.x - this.wrapper.position.x) * ease;
    this.wrapper.position.z += (state.z - this.wrapper.position.z) * ease;
    this.wrapper.rotation.set(0, state.face === 1 ? 0 : Math.PI, 0);
    if (state.down && this.pose !== 'down') {
      const fall = this.start('Death01');
      if (fall) fall.time = Math.max(0, fall.getClip().duration - 0.01);
      this.pose = 'down';
    } else if (!state.down && this.pose === 'down') {
      // the fall clip backwards is a short get-up
      const rise = this.start('Death01');
      if (rise) {
        rise.timeScale = -4;
        rise.time = rise.getClip().duration;
      }
      this.pose = 'rise';
      this.until = now + RISE_MS;
    } else if (!state.down && this.pose !== 'idle' && now >= this.until) {
      this.start('Idle_Loop', true);
      this.pose = 'idle';
    }
    this.mixer.update(dt);
  }
}
