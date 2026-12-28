// The live 3D match: a fixed side camera over a small ring, painted wrestlers and their clips.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { loadThree, type ThreeApi } from './threeLoader';
import { STYLE } from './style';
import { buildRing } from './ring';

export interface StageView {
  top: number;
  bottom: number;
  width: number;
  backdrop?: { src: string; left: number; top: number; width: number; height: number };
}

/** One wrestler the stage draws: his side and a stable id to match him with the bout. */
export interface StageMember {
  uid: string;
  team: 'player' | 'rival';
}

/** What the bout says about one wrestler right now. */
export interface StageMemberState {
  uid: string;
  onApron: boolean;
  down: boolean;
  hidden: boolean;
}

const FOV = 32;
const HOME_X = STYLE.rosterGap;
const VERTICAL_SPAN = 2.5;
const HORIZONTAL_SPAN = 2.85;
// Tag matches show the far corners too, so the partners on the apron fit beside the two men in the ring.
const TAG_HORIZONTAL_SPAN = 5.1;
// Where partners wait outside the ropes: on the far apron, one to each side, still inside the camera.
const APRON_X = 2.6;
const APRON_Y = -0.3;
const APRON_Z = -2.95;
const SWAP_MS = 420;
// Top Rope Splash spans the turnbuckle, the dive and the lying target, so it gets a wider view and a centred shift.
const TOP_ROPE_HORIZONTAL_SPAN = 5.3;
const TOP_ROPE_VERTICAL_SPAN = 5.1;
const MOVE_FRAME: Record<string, { horizontal: number; vertical: number }> = {
  top_rope_splash: { horizontal: TOP_ROPE_HORIZONTAL_SPAN, vertical: TOP_ROPE_VERTICAL_SPAN },
};
// Clips built from the corner pose in sheet space (origin at the turnbuckle) need shifting to centre stage.
const MOVE_SHIFT_X: Record<string, number> = { top_rope_splash: -2.05 };
// A missed splash leaves the target standing at home, so the diving man is centred on the ring instead.
const MOVE_MISS_SHIFT_X: Record<string, number> = { top_rope_splash: -1.6 };

interface Home {
  x: number;
  y: number;
  z: number;
  rot: number;
}

interface Glide {
  x: number;
  z: number;
  rot: number;
  start: number;
}

interface Fighter {
  uid: string;
  team: 'player' | 'rival';
  root: any;
  mixer: any;
  idle: any;
  down: boolean;
  wasDown: boolean;
  riseUntil: number;
  onApron: boolean;
  lastOnApron: boolean;
  hidden: boolean;
  glide?: Glide;
  target?: Home;
}

export class MatchStage {
  private renderer: any;
  private scene: any;
  private camera: any;
  private men: Fighter[] = [];
  private clips: any = {};
  private THREE: any;
  private running = true;
  private last = 0;
  private mode: 'idle' | 'move' = 'idle';
  private moveEndsAt = 0;
  private afterMoveDown: [boolean, boolean] = [false, false];
  private frameMove: string | null = null;
  private view?: StageView;
  private raf = 0;

  private constructor(
    api: ThreeApi,
    private canvas: HTMLCanvasElement
  ) {
    this.THREE = api.THREE;
  }

  static async start(
    host: HTMLElement,
    roster: StageMember[] = [
      { uid: 'player', team: 'player' },
      { uid: 'rival', team: 'rival' },
    ]
  ): Promise<MatchStage> {
    const api = await loadThree();
    const canvas = document.createElement('canvas');
    canvas.className = 'match-3d';
    canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;z-index:2;pointer-events:none;';
    host.appendChild(canvas);
    const stage = new MatchStage(api, canvas);
    await stage.build(api, roster);
    return stage;
  }

  private async build(api: ThreeApi, roster: StageMember[]): Promise<void> {
    const THREE = api.THREE;
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, alpha: true, antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setClearColor(0x000000, 0);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 100);

    this.scene.add(new THREE.HemisphereLight(STYLE.ambient, STYLE.background, STYLE.ambientIntensity));
    const key = new THREE.DirectionalLight(STYLE.keyLight, STYLE.keyIntensity);
    key.position.set(-3, 6, 5);
    this.scene.add(key);
    const rim = new THREE.DirectionalLight(STYLE.rimLight, STYLE.rimIntensity);
    rim.position.set(4, 3, -5);
    this.scene.add(rim);
    buildRing(this.scene, THREE);

    const loader = new api.GLTFLoader();
    const [clipGltf, gltfA, gltfB] = await Promise.all([
      loader.loadAsync('assets/3d/match/wrestler.glb'),
      loader.loadAsync('assets/3d/match/painted_a.glb'),
      loader.loadAsync('assets/3d/match/painted_b.glb'),
    ]);
    for (const clip of clipGltf.animations) this.clips[clip.name] = clip;
    const painted = { player: gltfA, rival: gltfB };

    for (const member of roster) {
      const root = api.clone(painted[member.team].scene);
      root.traverse((obj: any) => {
        if (obj.isMesh) obj.frustumCulled = false;
      });
      const wrapper = new THREE.Group();
      wrapper.add(root);
      this.scene.add(wrapper);
      const mixer = new THREE.AnimationMixer(root);
      const idleClip = this.clips['Idle_Loop'];
      const idle = idleClip ? mixer.clipAction(idleClip) : null;
      idle?.play();
      this.men.push({
        uid: member.uid,
        team: member.team,
        root: wrapper,
        mixer,
        idle,
        down: false,
        wasDown: false,
        riseUntil: 0,
        onApron: false,
        lastOnApron: false,
        hidden: false,
      });
    }
    this.idleAll();
    this.last = performance.now();
    this.tick();
  }

  private ringHome(team: Fighter['team']): Home {
    return team === 'player' ? { x: -HOME_X, y: 0, z: 0, rot: 0 } : { x: HOME_X, y: 0, z: 0, rot: Math.PI };
  }

  /** Partners stand on the far apron and face the middle of the ring. */
  private apronHome(team: Fighter['team']): Home {
    const x = team === 'player' ? -APRON_X : APRON_X;
    return { x, y: APRON_Y, z: APRON_Z, rot: Math.atan2(APRON_Z, -x) };
  }

  private home(man: Fighter): Home {
    return man.onApron ? this.apronHome(man.team) : this.ringHome(man.team);
  }

  private inRing(team: Fighter['team']): Fighter | undefined {
    return this.men.find((m) => m.team === team && !m.onApron && !m.hidden);
  }

  private idleAll(glide = false): void {
    this.mode = 'idle';
    if (this.frameMove) {
      this.frameMove = null;
      this.fitCamera();
    }
    const THREE = this.THREE;
    const fall = this.clips['Death01'];
    for (const man of this.men) {
      man.root.visible = !man.hidden;
      if (man.hidden) {
        man.mixer.stopAllAction();
        man.lastOnApron = man.onApron;
        continue;
      }
      const home = this.home(man);
      const changed = man.onApron !== man.lastOnApron;
      if (glide && changed) {
        man.glide = {
          x: man.root.position.x,
          z: man.root.position.z,
          rot: man.root.rotation.y,
          start: performance.now(),
        };
        man.target = home;
      } else {
        man.glide = undefined;
        man.target = undefined;
        man.root.position.set(home.x, home.y, home.z);
        man.root.rotation.set(0, home.rot, 0);
      }
      man.lastOnApron = man.onApron;
      man.mixer.stopAllAction();
      if (man.down && !man.onApron && fall) {
        const act = man.mixer.clipAction(fall);
        act.reset();
        act.setLoop(THREE.LoopOnce, 1);
        act.clampWhenFinished = true;
        act.play();
        act.time = Math.max(0, act.getClip().duration - 0.01);
      } else if (man.wasDown && !man.down && fall) {
        // he just got back to his feet: run the fall clip backwards as a short get-up
        const act = man.mixer.clipAction(fall);
        act.reset();
        act.setLoop(THREE.LoopOnce, 1);
        act.clampWhenFinished = true;
        act.timeScale = -4;
        act.play();
        act.time = act.getClip().duration;
        man.riseUntil = performance.now() + 620;
      } else {
        man.idle?.reset().play();
      }
      man.wasDown = man.down && !man.onApron;
    }
  }

  /** Updates who is in the ring, who waits on the apron, who is down and who has left the match. */
  syncMembers(players: StageMemberState[], rivals: StageMemberState[], glide = true): void {
    const apply = (list: StageMemberState[]) => {
      for (const state of list) {
        const man = this.men.find((m) => m.uid === state.uid);
        if (!man) continue;
        man.onApron = state.onApron;
        man.hidden = state.hidden;
        if (state.onApron || state.hidden) man.down = false;
        else man.down = state.down;
      }
    };
    apply(players);
    apply(rivals);
    if (this.mode === 'idle') this.idleAll(glide);
    else for (const man of this.men) man.root.visible = !man.hidden;
  }

  /** Puts both men in the ring back on their feet, facing off. */
  setDown(down: [boolean, boolean]): void {
    const p = this.inRing('player');
    const r = this.inRing('rival');
    if (p) p.down = down[0];
    if (r) r.down = down[1];
    if (this.mode === 'idle') this.idleAll();
  }

  /** Plays the built move clips: A for the attacker and B for the man taking it. Returns the clip length in ms. */
  playMove(attackerIsPlayer: boolean, moveId: string, lands: boolean, down: [boolean, boolean]): number {
    const THREE = this.THREE;
    const a = this.clips[`${moveId}_A`];
    const b = this.clips[`${moveId}_B`];
    const attacker = this.inRing(attackerIsPlayer ? 'player' : 'rival');
    const target = this.inRing(attackerIsPlayer ? 'rival' : 'player');
    if (!a || !b || !attacker || !target) return 0;
    this.mode = 'move';
    this.frameMove = MOVE_FRAME[moveId] ? moveId : null;
    this.fitCamera();
    this.afterMoveDown = down;
    let longest = 0;
    for (const man of [attacker, target]) {
      const isAttacker = man === attacker;
      const clip = isAttacker ? a : b;
      man.mixer.stopAllAction();
      man.riseUntil = 0;
      man.glide = undefined;
      man.target = undefined;
      longest = Math.max(longest, clip.duration);
      if (!isAttacker && !lands) {
        // a missed blow: the target stays home facing the attacker while the attacker swings air
        const home = this.ringHome(man.team);
        man.root.position.set(home.x, home.y, home.z);
        man.root.rotation.set(0, home.rot, 0);
        man.idle?.reset().play();
        continue;
      }
      const shift = ((lands ? MOVE_SHIFT_X : MOVE_MISS_SHIFT_X)[moveId] ?? 0) * (attackerIsPlayer ? 1 : -1);
      man.root.position.set(shift, 0, 0);
      // the built A clip faces the centre from the left; mirror the pair when the rival attacks
      // (on a miss the target already stayed at home facing him, so only the swinging man turns)
      man.root.rotation.set(0, attackerIsPlayer ? 0 : Math.PI, 0);
      const action = man.mixer.clipAction(clip);
      action.reset();
      action.setLoop(THREE.LoopOnce, 1);
      action.clampWhenFinished = true;
      action.play();
    }
    this.moveEndsAt = performance.now() + longest * 1000;
    return longest * 1000;
  }

  /** Called when the bout's own turn has finished, so the 3D men match the match state. */
  finishMove(down: [boolean, boolean]): void {
    const p = this.inRing('player');
    const r = this.inRing('rival');
    if (p) p.down = down[0];
    if (r) r.down = down[1];
    this.idleAll();
  }

  layout(view: StageView): void {
    this.view = view;
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    const vh = Math.max(80, view.bottom - view.top);
    this.renderer.setScissorTest(true);
    this.renderer.setViewport(0, h - view.bottom, w, vh);
    this.renderer.setScissor(0, h - view.bottom, w, vh);
    // The arena painting sits behind the transparent canvas, aligned with the 2D match's backdrop.
    const bg = view.backdrop;
    if (bg) {
      this.canvas.style.backgroundImage = `url("${bg.src}")`;
      this.canvas.style.backgroundRepeat = 'no-repeat';
      this.canvas.style.backgroundSize = `${bg.width}px ${bg.height}px`;
      this.canvas.style.backgroundPosition = `${bg.left}px ${bg.top}px`;
    } else {
      this.canvas.style.backgroundImage = 'none';
    }
    this.fitCamera();
  }

  private fitCamera(): void {
    const view = this.view;
    if (!view) return;
    const w = window.innerWidth;
    const vh = Math.max(80, view.bottom - view.top);
    this.camera.aspect = w / vh;
    this.camera.updateProjectionMatrix();
    const frame = this.frameMove ? MOVE_FRAME[this.frameMove] : undefined;
    const vertical = frame?.vertical ?? VERTICAL_SPAN;
    const horizontal = frame?.horizontal ?? (this.men.length > 2 ? TAG_HORIZONTAL_SPAN : HORIZONTAL_SPAN);
    const half = Math.tan((FOV * Math.PI) / 360);
    const dist = Math.max(vertical / (2 * half), horizontal / (2 * half * this.camera.aspect));
    this.camera.position.set(0, 1.65, dist);
    this.camera.lookAt(STYLE.lookAt[0], STYLE.lookAt[1], STYLE.lookAt[2]);
  }

  private stepGlide(man: Fighter, now: number): void {
    const glide = man.glide;
    const target = man.target;
    if (!glide || !target) return;
    const t = Math.min(1, (now - glide.start) / SWAP_MS);
    const ease = t * t * (3 - 2 * t);
    const dRot = Math.atan2(Math.sin(target.rot - glide.rot), Math.cos(target.rot - glide.rot));
    man.root.position.set(glide.x + (target.x - glide.x) * ease, target.y, glide.z + (target.z - glide.z) * ease);
    man.root.rotation.set(0, glide.rot + dRot * ease, 0);
    if (t >= 1) {
      man.glide = undefined;
      man.target = undefined;
    }
  }

  private tick = (): void => {
    if (!this.running) return;
    this.raf = requestAnimationFrame(this.tick);
    const now = performance.now();
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    for (const man of this.men) {
      if (man.glide) this.stepGlide(man, now);
      if (man.riseUntil && now >= man.riseUntil) {
        man.riseUntil = 0;
        man.mixer.stopAllAction();
        man.idle?.reset().play();
      }
      man.mixer.update(dt);
    }
    if (this.mode === 'move' && now >= this.moveEndsAt) this.finishMove(this.afterMoveDown);
    this.renderer.render(this.scene, this.camera);
  };

  dispose(): void {
    this.running = false;
    cancelAnimationFrame(this.raf);
    this.canvas.remove();
    this.renderer?.dispose();
  }
}
