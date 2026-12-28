// The live 3D match: a fixed side camera over a small ring, two painted wrestlers and their clips.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { loadThree, type ThreeApi } from './threeLoader';
import { STYLE } from './style';
import { buildRing, FLOOR_Y, MAT } from './matchRing';
import { fitLiveCamera, skeletonBones } from './fighterFrame';
import {
  actionAt,
  home,
  pairPose,
  pinCover,
  beginThrow,
  launchThrow,
  finishThrow,
  stepTravel,
  type Fighter,
  type PresentationKind,
} from './presentation';
import { MatchActors } from './matchActors';
import { THREE_D_MOVE_IDS } from '../../data/moves/threeD';
import { CAMERA_FOV, MOVE_MISS_SHIFT_X, moveFrameBox, type Bounds, type CameraFrame } from './moveFrames';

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
  private THREE: any;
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
    this.THREE = api.THREE;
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
      const idleClip = this.clips['Idle_Loop'];
      const idle = idleClip ? mixer.clipAction(idleClip) : null;
      idle?.play();
      this.men.push({
        root: wrapper,
        mixer,
        idle,
        bones: skeletonBones(root),
        down: false,
        wasDown: false,
        riseUntil: 0,
        outside: false,
      });
    }
    this.actors = new MatchActors({
      THREE,
      scene: this.scene,
      clone: api.clone,
      templates: painted.map((gltf) => gltf.scene),
      clips: this.clips,
      present: (kind, player, phase) => this.playPresentation(kind, player, phase),
    });
    this.idleAll();
    this.last = performance.now();
    this.tick();
  }

  private idleAll(): void {
    this.mode = 'idle';
    this.frameBox = null;
    this.resolveMove();
    const THREE = this.THREE;
    const fall = this.clips['Death01'];
    for (let i = 0; i < this.men.length; i++) {
      const man = this.men[i];
      home(man, i === 0);
      man.mixer.stopAllAction();
      if (man.down && fall) {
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
      man.wasDown = man.down;
      man.mixer.update(0);
    }
    this.fitCamera();
  }

  /** Puts both men back on their feet, facing off. */
  setDown(down: [boolean, boolean]): void {
    const changed = this.men.some((man, i) => man.down !== down[i]);
    this.men[0].down = down[0];
    this.men[1].down = down[1];
    if (this.mode === 'idle' && changed) this.idleAll();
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

  playMove(attackerIsPlayer: boolean, moveId: string, outcome: 'land' | 'dodge' | 'block'): void {
    this.resolveMove();
    const lands = outcome === 'land';
    this.mode = 'move';
    const a = this.clips[moveId + '_A'];
    const b = this.clips[moveId + '_B'];
    const mirrored = attackerIsPlayer ? 1 : -1;
    this.frameBox = moveFrameBox(moveId, attackerIsPlayer, lands);
    let seconds = 0;
    if (lands && a && b) {
      // Both clips share the same origin; never place the men independently on a landed strike.
      seconds = pairPose(this.THREE, this.men, this.clips, moveId, attackerIsPlayer);
      if (this.men.every((man) => man.outside)) {
        const dx = mirrored * (MAT / 2 + 1.1);
        for (const man of this.men) {
          man.root.position.x += dx;
          man.root.position.y = FLOOR_Y;
        }
        if (this.frameBox)
          this.frameBox = {
            ...this.frameBox,
            minX: this.frameBox.minX + dx,
            maxX: this.frameBox.maxX + dx,
            minY: this.frameBox.minY + FLOOR_Y,
            maxY: this.frameBox.maxY + FLOOR_Y,
          };
      }
    } else {
      // Missing a grab is a short visible recoil, not a full successful slam on thin air.
      // Other missed swings play the authored attacker clip; the target visibly sidesteps in depth.
      const atk = this.men[attackerIsPlayer ? 0 : 1];
      const target = this.men[attackerIsPlayer ? 1 : 0];
      if (lands) {
        // Non-library special actions still have a real 3D action and response.
        home(atk, attackerIsPlayer);
        home(target, !attackerIsPlayer);
        actionAt(this.THREE, atk, this.clips.Punch_Jab);
        actionAt(this.THREE, target, this.clips.Hit_Chest);
        seconds = Math.max(this.clips.Punch_Jab?.duration ?? 0, this.clips.Hit_Chest?.duration ?? 0);
      } else if (outcome === 'block') {
        home(atk, attackerIsPlayer);
        home(target, !attackerIsPlayer);
        actionAt(this.THREE, atk, this.clips.Hit_Chest);
        target.mixer.stopAllAction();
        target.idle?.reset().play();
        seconds = this.clips.Hit_Chest?.duration ?? 0;
      } else {
        atk.root.position.set(mirrored * (MOVE_MISS_SHIFT_X[moveId] ?? 0), atk.outside ? FLOOR_Y : 0, 0);
        atk.root.rotation.set(0, attackerIsPlayer ? 0 : Math.PI, 0);
        home(target, !attackerIsPlayer);
        target.root.position.z = -0.85;
        target.mixer.stopAllAction();
        target.idle?.reset().play();
        const swing = a ?? this.clips.Punch_Jab;
        actionAt(this.THREE, atk, swing);
        seconds = swing?.duration ?? 0;
      }
    }
    this.men.forEach((man) => {
      man.riseUntil = 0;
      man.mixer.update(0);
    });
    this.moveRemaining = Math.max(0.1, seconds);
    this.moveDone = new Promise<void>((resolve) => {
      this.moveResolve = resolve;
    });
    this.fitCamera();
  }

  /** Main combatants in a pin, throw, floor exchange or run-in. Supplemental roles live in MatchActors. */
  playPresentation(kind: PresentationKind, player: boolean, phase?: number): void {
    this.resolveMove();
    const man = this.men[player ? 0 : 1];
    const foe = this.men[player ? 1 : 0];
    this.mode = 'presentation';
    this.frameBox = null;
    if (kind === 'pin') {
      pinCover(this.THREE, this.men, this.clips, player);
    } else if (kind === 'pin-release') {
      if (!phase) this.idleAll();
    } else if (kind === 'throw') {
      beginThrow(this.THREE, this.men, this.clips, player);
    } else if (kind === 'throw-launch') {
      launchThrow(this.THREE, man, foe, this.clips, player, Boolean(phase));
    } else if (kind === 'throw-held') {
      if (!phase) {
        this.idleAll();
        return;
      }
      finishThrow(this.THREE, man, foe, this.clips, player);
    } else if (kind === 'outside') {
      man.outside = Boolean(phase);
      this.idleAll();
    } else if (kind === 'run-in-hit') {
      home(man, player);
      actionAt(this.THREE, man, this.clips.Hit_Chest);
    }
    this.fitCamera();
  }

  /** Called when the bout's own turn has finished, so the 3D man matches the match state. */
  finishMove(down: [boolean, boolean]): void {
    this.men[0].down = down[0];
    this.men[1].down = down[1];
    this.mode = 'idle';
    this.idleAll();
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
    for (const man of this.men) {
      if (man.riseUntil && now >= man.riseUntil) {
        man.riseUntil = 0;
        man.mixer.stopAllAction();
        man.idle?.reset().play();
      }
      man.mixer.update(dt);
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
