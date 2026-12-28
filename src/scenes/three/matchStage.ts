// The live 3D match: a fixed side camera over a small ring, two painted wrestlers and their clips.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { loadThree, type ThreeApi } from './threeLoader';
import { WrestlerMotion, placePair, type RingPose } from './matchMotion';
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
export class MatchStage {
  private renderer: any;
  private scene: any;
  private camera: any;
  private men: WrestlerMotion[] = [];
  private shadows: any[] = [];
  private clips: any = {};
  private running = true;
  readPoses?: () => [RingPose, RingPose] | null;
  private holding = false;
  private releaseUntil = 0;
  private clock = 0;
  private last = performance.now();
  private moveDone = Promise.resolve();
  private complete?: () => void;
  private playing = false;
  private moveEndsAt = 0;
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
      wrapper.position.x = i === 0 ? -HOME_X : HOME_X;
      const man = new WrestlerMotion(wrapper, mixer, this.clips, THREE, this.shadows[i]);
      man.settle('up', i === 0 ? 1 : -1, this.clock, true);
      this.men.push(man);
    }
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
      this.shadows.push(shadow);
    }
  }

  private syncPoses(): void {
    if (this.playing || !this.readPoses) return;
    const states = this.readPoses();
    if (!states) return;
    if (this.holding) {
      this.holding = false;
      this.releaseUntil = this.clock + Math.max(...this.men.map((man) => man.release(this.clock)));
    }
    if (this.clock < this.releaseUntil) return;
    const side = this.men[0].position().x <= this.men[1].position().x ? 1 : -1;
    this.men.forEach((man, i) => man.settle(states[i], i === 0 ? side : -side, this.clock));
  }

  playMove(attackerIsPlayer: boolean, moveId: string, lands: boolean, strike = true, keep = false): void {
    const a = this.clips[moveId + '_A'];
    const b = this.clips[moveId + '_B'];
    if (!a || !b) return;
    const attacker = this.men[attackerIsPlayer ? 0 : 1];
    const target = this.men[attackerIsPlayer ? 1 : 0];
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
    const placement = second
      ? placePair(from, [first.first, second.first, first.last, second.last], second.first.y < 0.48)
      : {
          direction,
          x: from[1].x - direction * 1.45 - direction * first.first.x,
          z: from[1].z - direction * first.first.z,
        };
    const now = this.clock;
    const distance = (p: (typeof from)[number], i: number) =>
      Math.hypot(placement.x + direction * p.x - from[i].x, placement.z + direction * p.z - from[i].z);
    const lead = Math.min(600, 160 + 220 * Math.max(distance(first.first, 0), second ? distance(second.first, 1) : 0));
    first.start(placement, now, lead);
    second?.start(placement, now, lead);
    this.playing = true;
    const duration = lead + Math.max(end, lands && !this.holding ? b.duration : 0) * 1000;
    this.moveEndsAt = now + duration;
    this.moveDone = new Promise<void>((resolve) => {
      this.complete = resolve;
    });
  }

  whenMoveDone(): Promise<void> {
    return this.moveDone;
  }

  finishMove(): void {
    // Hold the endpoint until the underlying turn resolves. Read the outcome on the next rendered frame.
    this.playing = false;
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
    const half = Math.tan((FOV * Math.PI) / 360);
    const dist = Math.max(VERTICAL_SPAN / (2 * half), HORIZONTAL_SPAN / (2 * half * this.camera.aspect));
    this.camera.position.set(0, 1.65, dist);
    this.camera.lookAt(STYLE.lookAt[0], STYLE.lookAt[1], STYLE.lookAt[2]);
  }

  private tick = (): void => {
    if (!this.running) return;
    this.raf = requestAnimationFrame(this.tick);
    const now = performance.now();
    // The same clock drives both clips and completion. Slow devices still show intermediate poses.
    this.clock += Math.min(100, now - this.last);
    this.last = now;
    this.syncPoses();
    for (const man of this.men) man.tick(this.clock);
    this.renderer.render(this.scene, this.camera);
    if (this.complete && this.clock >= this.moveEndsAt) {
      this.complete();
      this.complete = undefined;
    }
  };

  dispose(): void {
    this.running = false;
    this.complete?.();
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
