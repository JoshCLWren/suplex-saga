// The live 3D match: a side camera over the ring or the floor, and every man in the bout with his own model.
/* eslint-disable @typescript-eslint/no-explicit-any */
import type { ThreeApi } from './threeLoader';
import { loadModels, type Models } from './models';
import { STYLE } from './style';
import { buildRing } from './ring3d';
import { Fighter, type ManState } from './fighter';

export type { ManState } from './fighter';

export interface StageView {
  top: number;
  bottom: number;
  width: number;
  backdrop?: { src: string; left: number; top: number; width: number; height: number };
}

const FOV = 32;
const VERTICAL_SPAN = 2.5;
const HORIZONTAL_SPAN = 2.85;
// Half the width a man takes up, arms and all.
const BODY_ROOM = 0.65;
// Clips built from the corner pose in sheet space (origin at the turnbuckle) need shifting to centre stage.
const SPLASH_SHIFT = { hit: -2.05, miss: -1.6 };

export class MatchStage {
  private renderer: any;
  private scene: any;
  private camera: any;
  private men = new Map<string, Fighter>();
  private loading = new Set<string>();
  private models!: Models;
  private states: ManState[] = [];
  private api!: ThreeApi;
  private running = true;
  private last = 0;
  private splashUntil = 0;
  private raf = 0;
  private view = { x: 0, dist: 0 };
  private backdrop: HTMLDivElement;
  private backArt: HTMLDivElement;
  private ringArt: HTMLDivElement;

  private constructor(
    api: ThreeApi,
    private canvas: HTMLCanvasElement
  ) {
    this.api = api;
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

  /** `ring` is false for a fight on somebody's floor. */
  static async start(host: HTMLElement, ring: boolean): Promise<MatchStage> {
    const models = await loadModels();
    const api = models.api;
    const canvas = document.createElement('canvas');
    canvas.className = 'match-3d';
    canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;z-index:2;pointer-events:none;';
    const stage = new MatchStage(api, canvas);
    host.append(stage.backdrop, canvas);
    stage.models = models;
    stage.build(api, ring);
    return stage;
  }

  private build(api: ThreeApi, ring: boolean): void {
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
    if (ring) buildRing(THREE, this.scene);
    this.last = performance.now();
    this.tick();
  }

  /** Who is in the fight and where each one is. Called every frame. */
  sync(states: ManState[]): void {
    this.states = states;
    for (const state of states) {
      if (this.men.has(state.uid) || this.loading.has(state.uid)) continue;
      this.loading.add(state.uid);
      void this.models.model(state.model).then((model) => {
        this.loading.delete(state.uid);
        if (!this.running) return;
        const man = Fighter.create(this.api, this.models.clips, model, state);
        this.men.set(state.uid, man);
        this.scene.add(man.wrapper, man.shadow);
      });
    }
  }

  /** Plays the built move clips: A for the attacker and B for the man taking it. Returns the clip length in ms. */
  playMove(attackerUid: string, targetUid: string, moveId: string, lands: boolean): number {
    const attacker = this.men.get(attackerUid);
    const target = this.men.get(targetUid);
    const from = this.states.find((m) => m.uid === attackerUid);
    const to = this.states.find((m) => m.uid === targetUid);
    if (!attacker || !target || !from || !to || !this.models.clips[`${moveId}_A`] || !this.models.clips[`${moveId}_B`])
      return 0;
    const now = performance.now();
    // the built A clip faces right from the left: mirror the pair when the attacker comes from the right
    const turned = from.x > to.x;
    const splash = moveId === 'top_rope_splash';
    const shift = splash ? SPLASH_SHIFT[lands ? 'hit' : 'miss'] : 0;
    const x = (from.x + to.x) / 2 + shift * (turned ? -1 : 1);
    const z = (from.z + to.z) / 2;
    const ms = attacker.perform(`${moveId}_A`, x, z, turned, now);
    // on a miss the target stays where he is while the attacker swings air
    const duration = lands ? Math.max(ms, target.perform(`${moveId}_B`, x, z, turned, now)) : ms;
    if (splash) this.splashUntil = now + duration;
    return duration;
  }

  layout(view: StageView): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    const vh = Math.max(80, view.bottom - view.top);
    this.renderer.setScissorTest(true);
    this.renderer.setViewport(0, h - view.bottom, w, vh);
    this.renderer.setScissor(0, h - view.bottom, w, vh);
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
    this.camera.aspect = w / vh;
    this.camera.updateProjectionMatrix();
  }

  /** The camera stays on everyone in the fight: centred between them, far enough back to hold them all. */
  private frame(dt: number): void {
    const bodies = [...this.men.values()].filter((man) => man.wrapper.visible).map((man) => man.body());
    const lo = bodies.length ? Math.min(...bodies.map((b) => b.x)) : 0;
    const hi = bodies.length ? Math.max(...bodies.map((b) => b.x)) : 0;
    const half = Math.tan((FOV * Math.PI) / 360);
    const across = half * this.camera.aspect;
    const centre = (lo + hi) / 2;
    // a man nearer the camera than the middle of the ring needs it that much further back
    // Keep the turnbuckle and landing in view throughout the dive.
    const splash = performance.now() < this.splashUntil;
    const need = Math.max(
      (splash ? 5.3 : HORIZONTAL_SPAN) / (2 * across),
      (splash ? 5.1 : VERTICAL_SPAN) / (2 * half),
      ...bodies.map((b) => (Math.abs(b.x - centre) + BODY_ROOM) / across + b.z)
    );
    const ease = Math.min(1, dt * 4);
    this.view.x += (centre - this.view.x) * ease;
    // pull back at once enough to keep everyone in, close in gently
    this.view.dist = Math.max(
      need + Math.abs(centre - this.view.x) / across,
      this.view.dist + (need - this.view.dist) * ease
    );
    this.camera.position.set(this.view.x, 1.65, this.view.dist);
    this.camera.lookAt(this.view.x + STYLE.lookAt[0], STYLE.lookAt[1], STYLE.lookAt[2]);
  }

  private tick = (): void => {
    if (!this.running) return;
    this.raf = requestAnimationFrame(this.tick);
    const now = performance.now();
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    for (const [uid, man] of this.men) {
      const state = this.states.find((m) => m.uid === uid);
      man.wrapper.visible = man.shadow.visible = !!state;
      if (state) man.update(state, dt, now);
    }
    this.frame(dt);
    this.renderer.render(this.scene, this.camera);
  };

  dispose(): void {
    this.running = false;
    cancelAnimationFrame(this.raf);
    this.backdrop.remove();
    this.canvas.remove();
    this.renderer?.dispose();
  }
}
