// The live 3D match: a fixed side camera over a small ring, two painted wrestlers and their clips.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { loadThree, type ThreeApi } from './threeLoader';
import { STYLE } from './style';
import { buildRing, FLOOR_Y, MAT } from './matchRing';
import { fitLiveCamera, skeletonBones } from './fighterFrame';
import { travelTo, beginThrow, launchThrow, stepTravel, type Fighter, type PresentationKind } from './presentation';
import { WrestlerMotion, placePair, type RingPose } from './matchMotion';
import { MatchActors } from './matchActors';
import { THREE_D_MOVE_IDS } from '../../data/moves/threeD';
import { CAMERA_FOV, HOME_X, moveFrameBox, type Bounds, type CameraFrame } from './moveFrames';

export interface StageView {
  top: number;
  bottom: number;
  width: number;
  backdrop?: { src: string; left: number; top: number; width: number; height: number };
}

export class MatchStage {
  private renderer: any;
  private scene: any;
  private camera: any;
  private men: Fighter[] = [];
  private clips: any = {};
  readPoses?: () => [RingPose, RingPose] | null;
  private holding = false;
  private releaseUntil = 0;
  private clock = 0;
  private running = true;
  private last = 0;
  private mode: 'idle' | 'move' | 'presentation' = 'idle';
  private moveRemaining = 0;
  private moveResolve?: () => void;
  private moveDone: Promise<void> = Promise.resolve();
  private shadows: any[] = [];
  private point: any;
  public actors?: MatchActors;
  private frameBox: Bounds | null = null;
  private view?: StageView;
  private cameraFrame?: CameraFrame;
  private raf = 0;
  private backdrop: HTMLDivElement;
  private backArt: HTMLDivElement;
  private ringArt: HTMLDivElement;

  private constructor(
    api: ThreeApi,
    private canvas: HTMLCanvasElement
  ) {
    // One fixed backdrop above the 2D scene: the 2D camera shake cannot move part of the arena picture.
    this.backdrop = document.createElement('div');
    this.backdrop.className = 'match-3d-backdrop';
    this.backdrop.style.cssText =
      'position:absolute;inset:0;z-index:1;pointer-events:none;overflow:hidden;background:#090b16;';
    this.backArt = document.createElement('div');
    this.backArt.style.cssText =
      'position:absolute;inset:0;background-position:center;background-repeat:no-repeat;background-size:cover;opacity:0.55;';
    this.ringArt = document.createElement('div');
    this.ringArt.style.cssText = 'position:absolute;background-repeat:no-repeat;background-size:100% 100%;';
    this.backdrop.append(this.backArt, this.ringArt);
  }

  static async start(host: HTMLElement): Promise<MatchStage> {
    const api = await loadThree();
    const canvas = document.createElement('canvas');
    canvas.className = 'match-3d';
    canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;z-index:2;pointer-events:none;';
    const stage = new MatchStage(api, canvas);
    host.append(stage.backdrop, canvas);
    try {
      await stage.build(api);
      return stage;
    } catch (error) {
      stage.dispose();
      throw error;
    }
  }

  private async build(api: ThreeApi): Promise<void> {
    const THREE = api.THREE;
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, alpha: true, antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setClearColor(0x000000, 0);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(CAMERA_FOV, 1, 0.1, 100);

    this.scene.add(new THREE.HemisphereLight(STYLE.ambient, STYLE.background, STYLE.ambientIntensity));
    const key = new THREE.DirectionalLight(STYLE.keyLight, STYLE.keyIntensity);
    key.position.set(-3, 6, 5);
    this.scene.add(key);
    const rim = new THREE.DirectionalLight(STYLE.rimLight, STYLE.rimIntensity);
    rim.position.set(4, 3, -5);
    this.scene.add(rim);
    this.shadows = buildRing(THREE, this.scene);
    this.point = new THREE.Vector3();

    const loader = new api.GLTFLoader();
    const [clipGltf, gltfA, gltfB] = await Promise.all([
      loader.loadAsync('assets/3d/match/wrestler.glb'),
      loader.loadAsync('assets/3d/match/painted_a.glb'),
      loader.loadAsync('assets/3d/match/painted_b.glb'),
    ]);
    for (const clip of clipGltf.animations) this.clips[clip.name] = clip;
    for (const id of THREE_D_MOVE_IDS) {
      if (!this.clips[id + '_A'] || !this.clips[id + '_B']) throw new Error('Missing 3D clips for ' + id);
    }
    const painted = [gltfA, gltfB];

    for (let i = 0; i < 2; i++) {
      const root = api.clone(painted[i].scene);
      root.traverse((obj: any) => {
        if (obj.isMesh) obj.frustumCulled = false;
      });
      const wrapper = new THREE.Group();
      wrapper.add(root);
      this.scene.add(wrapper);
      const mixer = new THREE.AnimationMixer(root);
      wrapper.position.x = i === 0 ? -HOME_X : HOME_X;
      const motion = new WrestlerMotion(wrapper, mixer, this.clips, THREE);
      motion.settle('up', i === 0 ? 1 : -1, 0, 0, true);
      this.men.push({ root: wrapper, motion, bones: skeletonBones(root), outside: false });
    }
    this.actors = new MatchActors({
      THREE,
      scene: this.scene,
      clone: api.clone,
      templates: painted.map((gltf) => gltf.scene),
      clips: this.clips,
      present: (kind, player, phase) => this.playPresentation(kind, player, phase),
    });
    this.fitCamera();
    this.last = performance.now();
    this.tick();
  }

  private syncPoses(): void {
    if (this.mode !== 'idle' || !this.readPoses) return;
    const states = this.readPoses();
    if (!states) return;
    if (this.holding) {
      this.holding = false;
      this.releaseUntil = this.clock + Math.max(...this.men.map((man) => man.motion.release(this.clock)));
    }
    if (this.clock < this.releaseUntil) return;
    const side = this.men[0].motion.position().x <= this.men[1].motion.position().x ? 1 : -1;
    this.men.forEach(
      (man, i) =>
        !man.travel && man.motion.settle(states[i], i === 0 ? side : -side, this.clock, man.outside ? FLOOR_Y : 0)
    );
  }

  /** Real elapsed animation time, rather than a wall-clock timeout that can cut a clip short on a phone. */
  whenMoveDone(): Promise<void> {
    return this.moveDone;
  }

  private resolveMove(): void {
    this.moveResolve?.();
    this.moveResolve = undefined;
    this.moveRemaining = 0;
  }

  playMove(
    attackerIsPlayer: boolean,
    moveId: string,
    outcome: 'land' | 'dodge' | 'block',
    strike: boolean,
    keep = false
  ): void {
    this.resolveMove();
    const lands = outcome === 'land';
    this.mode = 'move';
    this.men.forEach((m) => {
      m.travel = undefined;
    });
    const a = outcome === 'block' ? this.clips.Hit_Chest : (this.clips[moveId + '_A'] ?? this.clips.Punch_Jab);
    const b = this.clips[moveId + '_B'] ?? this.clips.Hit_Chest;
    const attacker = this.men[attackerIsPlayer ? 0 : 1].motion;
    const target = this.men[attackerIsPlayer ? 1 : 0].motion;
    const from = [attacker.position(), target.position()];
    // A failed hold ends at the reach. Never lift or throw an absent opponent.
    // docs/moves/camel_clutch.md, frame 186 at 60 fps, just before the release.
    this.holding = lands && keep && moveId === 'camel_clutch';
    this.releaseUntil = 0;
    const end = this.holding
      ? 186 / 60
      : lands || (strike && moveId !== 'running_lariat')
        ? a.duration
        : Math.min(a.duration, 0.32);
    const first = attacker.prepare(a, 0, end);
    const second = lands ? target.prepare(b, 0, this.holding ? end : b.duration) : undefined;
    const direction = from[0].x <= from[1].x ? 1 : -1;
    this.frameBox = moveFrameBox(moveId, direction === 1, lands);
    const floor = this.men.every((m) => m.outside);
    const placement = second
      ? placePair(from, [first.first, second.first, first.last, second.last], second.first.y < 0.48)
      : { direction, x: from[0].x - direction * first.first.x, z: from[0].z - direction * first.first.z };
    if (floor && second) {
      const side = Math.sign(from[1].x) || 1;
      const left = Math.min(...[first.first, first.last, second.first, second.last].map((p) => side * direction * p.x));
      placement.x = side * (MAT / 2 + 0.55 - left);
    }
    const transform = { ...placement, y: floor ? FLOOR_Y : 0 };
    if (outcome === 'dodge' && from[1].y - transform.y > 0.48) {
      const dodge = target.prepare(this.clips.Idle_Loop);
      dodge.start(
        {
          direction: -direction,
          x: from[1].x + direction * dodge.first.x,
          y: transform.y,
          z: from[0].z + (from[0].z > 0 ? -0.85 : 0.85),
        },
        this.clock,
        220
      );
    }
    const now = this.clock;
    const distance = (p: (typeof from)[number], i: number) =>
      Math.hypot(placement.x + direction * p.x - from[i].x, placement.z + direction * p.z - from[i].z);
    const lead = Math.min(600, 160 + 220 * Math.max(distance(first.first, 0), second ? distance(second.first, 1) : 0));
    first.start(transform, now, lead);
    second?.start(transform, now, lead);
    this.moveRemaining = lead / 1000 + Math.max(end, lands && !this.holding ? b.duration : 0);
    this.moveDone = new Promise<void>((resolve) => {
      this.moveResolve = resolve;
    });
    this.fitCamera();
  }

  playPresentation(kind: PresentationKind, player: boolean, phase?: number): void {
    const man = this.men[player ? 0 : 1];
    const foe = this.men[player ? 1 : 0];
    const at = man.motion.position();
    const other = foe.motion.position();
    const direction = at.x <= other.x ? 1 : -1;
    if (kind === 'run-in-hit') {
      // A grounded target must not stand up to play a chest reaction.
      if (this.mode !== 'idle' || this.readPoses?.()?.[player ? 0 : 1] !== 'up') return;
      man.motion.event(this.clips.Hit_Chest, direction, this.clock, man.outside ? FLOOR_Y : 0, 90);
      this.releaseUntil = this.clock + 450;
      return;
    }
    this.resolveMove();
    this.mode = 'presentation';
    this.frameBox = null;
    if (kind === 'pin') {
      // Freeze the approved cover pair at frame 57, translated to the actual victim.
      const t = 57 / 30;
      const a = man.motion.prepare(this.clips.top_rope_splash_A, t, t);
      const b = foe.motion.prepare(this.clips.top_rope_splash_B, t, t);
      const pin = { direction, x: other.x - direction * b.first.x, z: other.z - direction * b.first.z };
      a.start(pin, this.clock, 350);
      b.start(pin, this.clock, 350);
    } else if (kind === 'pin-release') {
      if (!phase) this.finishMove();
    } else if (kind === 'throw') {
      beginThrow(this.men, this.clips, player, direction, this.clock);
    } else if (kind === 'throw-launch') {
      launchThrow(man, foe, this.clips, direction, Boolean(phase), this.clock);
    } else if (kind === 'throw-held') {
      if (phase) foe.outside = true;
      this.finishMove();
    } else if (kind === 'outside') {
      if (man.outside !== Boolean(phase)) {
        man.outside = Boolean(phase);
        const side = Math.sign(man.outside ? other.x : at.x) || -direction;
        const destination = side * (man.outside ? MAT / 2 + 0.65 : MAT / 2 - 0.65);
        // The thrower may still occupy the entry point. Step back while the other man returns.
        if (
          !man.outside &&
          !foe.outside &&
          side * (destination - other.x) < 0.92 &&
          this.readPoses?.()?.[player ? 1 : 0] === 'up'
        ) {
          travelTo(
            foe,
            foe.root.position.x + destination - side * 0.92 - other.x,
            0,
            foe.root.position.z - other.z,
            0.55
          );
        }
        travelTo(
          man,
          man.root.position.x + destination - at.x,
          man.outside ? FLOOR_Y : 0,
          man.root.position.z - at.z,
          0.65,
          0.32
        );
      }
      this.finishMove();
    }
    this.fitCamera();
  }

  finishMove(): void {
    this.mode = 'idle';
    this.frameBox = null;
  }

  layout(view: StageView): void {
    this.view = view;
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    const scale = w / Math.max(1, view.width);
    const top = Math.max(0, Math.min(h - 1, view.top * scale));
    const bottom = Math.max(top + 1, Math.min(h, view.bottom * scale));
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h, false);
    const vh = bottom - top;
    this.camera.aspect = w / vh;
    this.camera.updateProjectionMatrix();
    this.renderer.setScissorTest(true);
    this.renderer.setViewport(0, h - bottom, w, vh);
    this.renderer.setScissor(0, h - bottom, w, vh);
    // The arena painting is one fixed layer behind the 3D canvas, aligned with the 2D match's backdrop.
    const bg = view.backdrop;
    if (bg) {
      const src = `url("${bg.src}")`;
      this.backdrop.style.display = 'block';
      this.backArt.style.backgroundImage = src;
      this.ringArt.style.backgroundImage = src;
      this.ringArt.style.left = `${bg.left}px`;
      this.ringArt.style.top = `${bg.top}px`;
      this.ringArt.style.width = `${bg.width}px`;
      this.ringArt.style.height = `${bg.height}px`;
    } else {
      this.backdrop.style.display = 'none';
    }
    this.fitCamera();
  }

  private fitCamera(dt = 0): void {
    if (!this.view) return;
    this.cameraFrame = fitLiveCamera({
      camera: this.camera,
      men: this.men,
      point: this.point,
      shadows: this.shadows,
      extra: this.actors?.bounds(),
      frameBox: this.frameBox,
      idle: this.mode === 'idle',
      previous: this.cameraFrame,
      dt,
    });
  }

  private tick = (): void => {
    if (!this.running) return;
    this.raf = requestAnimationFrame(this.tick);
    const now = performance.now();
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.clock += dt * 1000;
    this.syncPoses();
    for (const man of this.men) {
      man.motion.tick(this.clock);
      stepTravel(man, dt);
    }
    this.actors?.update(dt);
    if (this.mode === 'move' && this.moveRemaining > 0) {
      this.moveRemaining -= dt;
      if (this.moveRemaining <= 0) this.resolveMove();
    }
    this.fitCamera(dt);
    this.renderer.render(this.scene, this.camera);
  };

  dispose(): void {
    this.running = false;
    cancelAnimationFrame(this.raf);
    this.resolveMove();
    this.actors?.dispose();
    this.backdrop.remove();
    this.canvas.remove();
    this.renderer?.dispose();
  }
}
