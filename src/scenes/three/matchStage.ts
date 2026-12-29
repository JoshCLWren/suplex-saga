// The live 3D match: a side camera over the ring or the floor, and every man in the bout with his own model.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { loadThree, type ThreeApi } from './threeLoader';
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
// Clips built from the corner pose in sheet space (origin at the turnbuckle) need shifting to centre stage.
const MOVE_SHIFT_X: Record<string, number> = { top_rope_splash: -2.6 };
/** A man whose own model will not load still has a body. */
const STAND_IN = 'assets/3d/match/painted_a.glb';
export const modelUrl = (model: string): string => (model ? `assets/3d/men/${model}.glb` : STAND_IN);

export class MatchStage {
  private renderer: any;
  private scene: any;
  private camera: any;
  private men = new Map<string, Fighter>();
  private loading = new Set<string>();
  private models = new Map<string, Promise<any>>();
  private states: ManState[] = [];
  private clips: Record<string, any> = {};
  private api!: ThreeApi;
  private loader: any;
  private running = true;
  private last = 0;
  private raf = 0;
  private view = { x: 0, wide: HORIZONTAL_SPAN };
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
    const api = await loadThree();
    const canvas = document.createElement('canvas');
    canvas.className = 'match-3d';
    canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;z-index:2;pointer-events:none;';
    const stage = new MatchStage(api, canvas);
    host.append(stage.backdrop, canvas);
    await stage.build(api, ring);
    return stage;
  }

  private async build(api: ThreeApi, ring: boolean): Promise<void> {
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

    this.loader = new api.GLTFLoader();
    if (api.DRACOLoader) {
      this.loader.setDRACOLoader(new api.DRACOLoader().setDecoderPath('assets/3d/draco/').setDecoderConfig({ type: 'js' }));
    }
    const moves = await this.loader.loadAsync('assets/3d/match/wrestler.glb');
    for (const clip of moves.animations) this.clips[clip.name] = clip;
    this.last = performance.now();
    this.tick();
  }

  private model(id: string): Promise<any> {
    let model = this.models.get(id);
    if (!model) {
      model = this.loader
        .loadAsync(modelUrl(id))
        .catch(() => this.loader.loadAsync(STAND_IN))
        .then((gltf: any) => gltf.scene);
      this.models.set(id, model!);
    }
    return model!;
  }

  /** Who is in the fight and where each one is. Called every frame. */
  sync(states: ManState[]): void {
    this.states = states;
    for (const state of states) {
      if (this.men.has(state.uid) || this.loading.has(state.uid)) continue;
      this.loading.add(state.uid);
      void this.model(state.model).then((model) => {
        this.loading.delete(state.uid);
        if (!this.running) return;
        const man = Fighter.create(this.api, this.clips, model, state);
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
    if (!attacker || !target || !from || !to || !this.clips[`${moveId}_A`] || !this.clips[`${moveId}_B`]) return 0;
    const now = performance.now();
    // the built A clip faces right from the left: mirror the pair when the attacker comes from the right
    const turned = from.x > to.x;
    const x = (from.x + to.x) / 2 + (lands ? (MOVE_SHIFT_X[moveId] ?? 0) * (turned ? -1 : 1) : 0);
    const z = (from.z + to.z) / 2;
    const ms = attacker.perform(`${moveId}_A`, x, z, turned, now);
    // on a miss the target stays where he is while the attacker swings air
    return lands ? Math.max(ms, target.perform(`${moveId}_B`, x, z, turned, now)) : ms;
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
    let lo = Infinity;
    let hi = -Infinity;
    for (const man of this.men.values()) {
      if (!man.wrapper.visible) continue;
      lo = Math.min(lo, man.wrapper.position.x);
      hi = Math.max(hi, man.wrapper.position.x);
    }
    if (lo > hi) lo = hi = 0;
    const ease = Math.min(1, dt * 4);
    this.view.x += ((lo + hi) / 2 - this.view.x) * ease;
    this.view.wide += (Math.max(HORIZONTAL_SPAN, hi - lo + 1.6) - this.view.wide) * ease;
    const half = Math.tan((FOV * Math.PI) / 360);
    const dist = Math.max(VERTICAL_SPAN / (2 * half), this.view.wide / (2 * half * this.camera.aspect));
    this.camera.position.set(this.view.x, 1.65, dist);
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
