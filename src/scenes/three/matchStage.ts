// The live 3D match: a fixed side camera over a small ring, two painted wrestlers and their clips.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { loadThree, type ThreeApi } from './threeLoader';
import { STYLE, decalMaterial, ringMaterial } from './style';

export interface StageView {
  top: number;
  bottom: number;
  width: number;
  backdrop?: { src: string; left: number; top: number; width: number; height: number };
}

const FOV = 32;
const MAT = STYLE.ringRadius * 2;
const HOME_X = STYLE.rosterGap;
const VERTICAL_SPAN = 2.5;
const HORIZONTAL_SPAN = 2.85;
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

interface Fighter {
  root: any;
  mixer: any;
  idle: any;
  down: boolean;
  wasDown: boolean;
  riseUntil: number;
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
    await stage.build(api);
    return stage;
  }

  private async build(api: ThreeApi): Promise<void> {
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
    this.buildRing(THREE);

    const loader = new api.GLTFLoader();
    const [clipGltf, gltfA, gltfB] = await Promise.all([
      loader.loadAsync('assets/3d/match/wrestler.glb'),
      loader.loadAsync('assets/3d/match/painted_a.glb'),
      loader.loadAsync('assets/3d/match/painted_b.glb'),
    ]);
    for (const clip of clipGltf.animations) this.clips[clip.name] = clip;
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
      this.men.push({ root: wrapper, mixer, idle, down: false, wasDown: false, riseUntil: 0 });
    }
    this.idleAll();
    this.last = performance.now();
    this.tick();
  }

  private buildRing(THREE: any): void {
    const matCanvas = document.createElement('canvas');
    matCanvas.width = 512;
    matCanvas.height = 512;
    const ctx = matCanvas.getContext('2d')!;
    ctx.fillStyle = '#27407a';
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = '#dce6ff';
    ctx.lineWidth = 10;
    ctx.strokeRect(24, 24, 464, 464);
    ctx.strokeStyle = '#8aa4e8';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(256, 256, 84, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(24, 256);
    ctx.lineTo(488, 256);
    ctx.stroke();
    const matTexture = new THREE.CanvasTexture(matCanvas);
    matTexture.colorSpace = THREE.SRGBColorSpace;
    const matTop = new THREE.Mesh(
      new THREE.PlaneGeometry(MAT, MAT),
      new THREE.MeshStandardMaterial({ map: matTexture, roughness: 0.9 })
    );
    matTop.rotation.x = -Math.PI / 2;
    matTop.position.y = 0.01;
    this.scene.add(matTop);
    const apron = new THREE.Mesh(new THREE.BoxGeometry(MAT, 0.5, MAT), ringMaterial(THREE, STYLE.apron));
    apron.position.y = -0.26;
    this.scene.add(apron);

    const postR = 0.055;
    const corner = MAT / 2;
    for (const [x, z] of [
      [-corner, -corner],
      [corner, -corner],
      [-corner, corner],
      [corner, corner],
    ]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(postR, postR, 1.35, 12), ringMaterial(THREE, STYLE.post));
      post.position.set(x, 0.675, z);
      this.scene.add(post);
      const pad = new THREE.Mesh(
        new THREE.CylinderGeometry(postR * 2.1, postR * 2.1, 0.34, 12),
        ringMaterial(THREE, STYLE.pads)
      );
      pad.position.set(x, 0.95, z);
      this.scene.add(pad);
    }
    const ropeGeo = new THREE.CylinderGeometry(0.022, 0.022, MAT, 8);
    const ropeMat = ringMaterial(THREE, STYLE.rope);
    for (const h of [0.46, 0.76, 1.06]) {
      for (const z of [-corner, corner]) {
        const rope = new THREE.Mesh(ropeGeo, ropeMat);
        rope.rotation.z = Math.PI / 2;
        rope.position.set(0, h, z);
        this.scene.add(rope);
      }
      for (const x of [-corner, corner]) {
        const rope = new THREE.Mesh(ropeGeo, ropeMat);
        rope.rotation.x = Math.PI / 2;
        rope.position.set(x, h, 0);
        this.scene.add(rope);
      }
    }
    // A soft contact patch under each man keeps him on the mat rather than floating over it.
    for (const i of [-1, 1]) {
      const shadowTex = new THREE.CanvasTexture(shadowCanvas());
      const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), decalMaterial(THREE, shadowTex));
      shadow.rotation.x = -Math.PI / 2;
      shadow.position.set(i * HOME_X, 0.02, 0);
      shadow.renderOrder = 1;
      this.scene.add(shadow);
    }
  }

  private idleAll(): void {
    this.mode = 'idle';
    if (this.frameMove) {
      this.frameMove = null;
      this.fitCamera();
    }
    const THREE = this.THREE;
    const fall = this.clips['Death01'];
    for (let i = 0; i < this.men.length; i++) {
      const man = this.men[i];
      man.root.position.set(i === 0 ? -HOME_X : HOME_X, 0, 0);
      man.root.rotation.set(0, i === 0 ? 0 : Math.PI, 0);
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
    }
  }

  /** Puts both men back on their feet, facing off. */
  setDown(down: [boolean, boolean]): void {
    this.men[0].down = down[0];
    this.men[1].down = down[1];
    if (this.mode === 'idle') this.idleAll();
  }

  /** Plays the built move clips: A for the attacker and B for the man taking it. Returns the clip length in ms. */
  playMove(attackerIsPlayer: boolean, moveId: string, lands: boolean, down: [boolean, boolean]): number {
    const THREE = this.THREE;
    const a = this.clips[`${moveId}_A`];
    const b = this.clips[`${moveId}_B`];
    if (!a || !b) return 0;
    this.mode = 'move';
    this.frameMove = MOVE_FRAME[moveId] ? moveId : null;
    this.fitCamera();
    this.afterMoveDown = down;
    let longest = 0;
    for (let i = 0; i < 2; i++) {
      const man = this.men[i];
      const isAttacker = (i === 0) === attackerIsPlayer;
      const clip = isAttacker ? a : b;
      man.mixer.stopAllAction();
      man.riseUntil = 0;
      longest = Math.max(longest, clip.duration);
      if (!isAttacker && !lands) {
        // a missed blow: the target stays home facing the attacker while the attacker swings air
        man.root.position.set(i === 0 ? -HOME_X : HOME_X, 0, 0);
        man.root.rotation.set(0, i === 0 ? 0 : Math.PI, 0);
        man.idle?.reset().play();
        continue;
      }
      const shift = ((lands ? MOVE_SHIFT_X : MOVE_MISS_SHIFT_X)[moveId] ?? 0) * (attackerIsPlayer ? 1 : -1);
      man.root.position.set(shift, 0, 0);
      // the built A clip faces the centre from the left; mirror the pair when the rival attacks
      // (on a miss the target already stayed at home facing him, so only the swinging man turns)
      man.root.rotation.set(0, !attackerIsPlayer && (lands || isAttacker) ? Math.PI : 0, 0);
      const action = man.mixer.clipAction(clip);
      action.reset();
      action.setLoop(THREE.LoopOnce, 1);
      action.clampWhenFinished = true;
      action.play();
    }
    this.moveEndsAt = performance.now() + longest * 1000;
    return longest * 1000;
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
    const horizontal = frame?.horizontal ?? HORIZONTAL_SPAN;
    const half = Math.tan((FOV * Math.PI) / 360);
    const dist = Math.max(vertical / (2 * half), horizontal / (2 * half * this.camera.aspect));
    this.camera.position.set(0, 1.65, dist);
    this.camera.lookAt(STYLE.lookAt[0], STYLE.lookAt[1], STYLE.lookAt[2]);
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
    }
    if (this.mode === 'move' && now >= this.moveEndsAt) this.finishMove(this.afterMoveDown);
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

function shadowCanvas(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0, 'rgba(0,0,0,0.55)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return canvas;
}
