// The live 3D stage: two wrestlers from the game's rigged GLB, both men poseable live.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/+esm';
import { GLTFLoader } from 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/loaders/GLTFLoader.js/+esm';
import * as SkeletonUtils from 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/utils/SkeletonUtils.js/+esm';
import { toBlenderPos, toBlenderQuat } from './model.js';

const GLB = new URL('../../assets/3d/match/wrestler.glb', import.meta.url).href;
const FOV = 32;

const LOOKS = {
  A: { skin: '#e0ac7e', gear: '#c33a34', boots: '#2a1d1d' },
  B: { skin: '#8b5a3c', gear: '#2e63b8', boots: '#1c1c26' },
};
const rgb = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

function paintMesh(mesh, look) {
  mesh.geometry = mesh.geometry.clone();
  const geo = mesh.geometry;
  const regions = geo.attributes.uv1 ?? geo.attributes.uv2;
  const count = geo.attributes.position.count;
  const colors = new Float32Array(count * 3);
  const skin = rgb(look.skin);
  const gear = rgb(look.gear);
  const boots = rgb(look.boots);
  for (let i = 0; i < count; i++) {
    const region = regions ? Math.round(regions.getX(i) * 8) : 0;
    const c = region === 4 ? boots : region === 1 || region === 2 ? gear : skin;
    colors[i * 3] = c[0] / 255;
    colors[i * 3 + 1] = c[1] / 255;
    colors[i * 3 + 2] = c[2] / 255;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  mesh.material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0 });
  mesh.frustumCulled = false;
}

function matTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext('2d');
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
  return new THREE.CanvasTexture(canvas);
}

export class Stage {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0b1020);
    this.camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 100);
    this.scene.add(new THREE.HemisphereLight(0x8899cc, 0x0b1020, 1.35));
    const key = new THREE.DirectionalLight(0xfff0d0, 2.1);
    key.position.set(-3, 6, 5);
    this.scene.add(key);
    const rim = new THREE.DirectionalLight(0x6ea8ff, 0.9);
    rim.position.set(4, 3, -5);
    this.scene.add(rim);
    this.buildMat();
    this.men = [];
    this.clips = new Map();
    this.fps = 30;
    this.running = true;
    this.tick = this.tick.bind(this);
    requestAnimationFrame(this.tick);
  }

  buildMat() {
    const texture = matTexture();
    texture.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.Mesh(
      new THREE.PlaneGeometry(5.2, 5.2),
      new THREE.MeshStandardMaterial({ map: texture, roughness: 0.9 })
    );
    mat.rotation.x = -Math.PI / 2;
    this.scene.add(mat);
  }

  async load() {
    const loader = new GLTFLoader();
    const gltf = await loader.loadAsync(GLB);
    for (const clip of gltf.animations) this.clips.set(clip.name, clip);
    for (const who of ['A', 'B']) {
      const root = SkeletonUtils.clone(gltf.scene);
      root.traverse((o) => {
        if (o.isMesh) paintMesh(o, LOOKS[who]);
      });
      this.scene.add(root);
      const armature = root.getObjectByName('Wrestler_A');
      const bones = [];
      armature.traverse((o) => {
        if (o.isBone) bones.push(o);
      });
      this.men.push({
        who,
        root,
        armature,
        bones,
        rest: bones.map((b) => b.position.clone()),
        restQuat: bones.map((b) => b.quaternion.clone()),
      });
    }
    this.scene.updateMatrixWorld(true);
    this.rootNodes = this.men.map((man) => {
      const root = man.armature.getObjectByName('root');
      return root && root !== man.armature ? root : man.armature;
    });
    this.restArm = this.men.map((man, m) => this.armatureSpace(man, this.rootNodes[m]));
    this.man = (who) => this.men.find((m) => m.who === who);
    return [...this.clips.keys()];
  }

  /** Every bone's position and rotation in the armature's own space (the skeleton root's frame). */
  armatureSpace(man, root) {
    const frameQuat = root.getWorldQuaternion(new THREE.Quaternion());
    const inv = frameQuat.clone().invert();
    const framePos = root.getWorldPosition(new THREE.Vector3());
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    return man.bones.map((b) => {
      b.getWorldPosition(pos);
      b.getWorldQuaternion(quat);
      return {
        pos: pos.clone().sub(framePos).applyQuaternion(inv),
        quat: quat.clone().premultiply(inv),
      };
    });
  }

  moveIds() {
    return [...new Set([...this.clips.keys()].map((n) => n.replace(/_[AB]$/, '')))].sort();
  }

  /** Freezes the rig while sampling a built move: returns [{frame, pair}] for the frames asked for. */
  sampleMove(id, frames) {
    const actions = this.men.map((man, i) => {
      const clip = this.clips.get(`${id}_${i === 0 ? 'A' : 'B'}`);
      if (!clip) return null;
      const mixer = new THREE.AnimationMixer(man.root);
      const action = mixer.clipAction(clip);
      action.play();
      return { mixer, action };
    });
    const out = frames.map((frame) => {
      for (const entry of actions) {
        if (!entry) continue;
        entry.mixer.setTime(frame / this.fps);
        entry.action.time = frame / this.fps;
        entry.mixer.update(0);
      }
      this.scene.updateMatrixWorld(true);
      return { frame, pair: this.readPair() };
    });
    for (const entry of actions) entry?.mixer.stopAllAction();
    for (const man of this.men) this.resetRest(man);
    return out;
  }

  resetRest(man) {
    man.root.traverse((o) => {
      if (o.isMesh && o.skeleton) o.skeleton.pose();
    });
    for (let i = 0; i < man.bones.length; i++) {
      man.bones[i].quaternion.copy(man.restQuat[i]);
      man.bones[i].position.copy(man.rest[i]);
    }
    man.armature.position.set(0, 0, 0);
    man.armature.quaternion.set(0, 0, 0, 1);
  }

  readPair() {
    const pair = {};
    for (const man of this.men) {
      const bones = {};
      const shifts = {};
      for (let i = 0; i < man.bones.length; i++) {
        const b = man.bones[i];
        bones[b.name] = b.quaternion.toArray();
        if (b.position.distanceToSquared(man.rest[i]) > 1e-8) shifts[b.name] = b.position.toArray();
      }
      pair[man.who] = {
        root: { pos: man.armature.position.toArray(), quat: man.armature.quaternion.toArray() },
        bones,
        shifts,
      };
    }
    return pair;
  }

  applyPair(pair) {
    for (const man of this.men) {
      const pose = pair[man.who];
      if (!pose) continue;
      man.armature.position.fromArray(pose.root.pos);
      man.armature.quaternion.fromArray(pose.root.quat);
      for (let i = 0; i < man.bones.length; i++) {
        const b = man.bones[i];
        const q = pose.bones[b.name];
        if (q) b.quaternion.fromArray(q);
        const s = pose.shifts?.[b.name];
        if (s) b.position.fromArray(s);
        else b.position.copy(man.rest[i]);
      }
    }
    this.scene.updateMatrixWorld(true);
    this.fitPose();
  }

  /** Applies a pair and reports both men's world placement and each bone's armature-space transform. */
  worldPair(pair) {
    this.applyPair(pair);
    this.scene.updateMatrixWorld(true);
    const out = {};
    this.men.forEach((man, m) => {
      const frame = this.armatureSpace(man, this.rootNodes[m]);
      const bones = {};
      for (let i = 0; i < man.bones.length; i++) {
        const b = man.bones[i];
        const cur = frame[i];
        const rest = this.restArm[m][i];
        const spin = Math.abs(cur.quat.dot(rest.quat)) > 0.999999;
        const same = spin && cur.pos.distanceToSquared(rest.pos) < 1e-8;
        if (same) continue;
        bones[b.name] = [
          ...[cur.pos.x, cur.pos.y, cur.pos.z].map((v) => Number(v.toFixed(4))),
          ...[cur.quat.x, cur.quat.y, cur.quat.z, cur.quat.w].map((v) => Number(v.toFixed(5))),
        ];
      }
      const pos = new THREE.Vector3();
      const quat = new THREE.Quaternion();
      man.armature.getWorldPosition(pos);
      man.armature.getWorldQuaternion(quat);
      out[man.who] = {
        root: toBlenderPos(pos.toArray()),
        rot: toBlenderQuat(quat.toArray()),
        bones,
      };
    });
    return out;
  }

  /** Lifts or lowers a man so his lowest bone rests on the mat. */
  snapToMat(who) {
    const man = this.man(who);
    this.scene.updateMatrixWorld(true);
    let low = Infinity;
    const p = new THREE.Vector3();
    for (const b of man.bones) {
      b.getWorldPosition(p);
      if (p.y < low) low = p.y;
    }
    man.armature.position.y += 0.06 - low;
    this.scene.updateMatrixWorld(true);
  }

  /** Keep both posed wrestlers and their joint handles inside the stage. */
  fitPose() {
    const bounds = new THREE.Box3();
    const point = new THREE.Vector3();
    for (const man of this.men) {
      for (const bone of man.bones) bounds.expandByPoint(point.setFromMatrixPosition(bone.matrixWorld));
    }
    const half = Math.tan((FOV * Math.PI) / 360);
    const aspect = this.camera.aspect;
    const nominal = Math.max(1.25 / half, 1.45 / (half * aspect));
    if (bounds.isEmpty()) {
      this.camera.position.set(0, 1.35, nominal);
      this.camera.lookAt(0, 1.1, 0);
      this.camera.updateMatrixWorld(true);
      return;
    }

    // Bones cover the entire animated skeleton; allow room for mesh, boots and handles.
    bounds.expandByScalar(0.28);
    const center = bounds.getCenter(new THREE.Vector3());
    const extent = bounds.getSize(new THREE.Vector3()).multiplyScalar(0.5);
    const view = new THREE.Vector3(0, 0.05, 1).normalize();
    // Conservative extents in the camera plane, including depth toward the eye.
    const up = extent.y * view.z + extent.z * view.y;
    const near = extent.y * view.y + extent.z * view.z;
    const distance = Math.max(nominal, near + Math.max(up / half, extent.x / (half * aspect)));
    this.camera.position.copy(center).addScaledVector(view, distance);
    this.camera.lookAt(center);
    this.camera.updateMatrixWorld(true);
  }

  resize() {
    const width = this.canvas.clientWidth;
    const height = this.canvas.clientHeight;
    if (!width || !height || (width === this.viewWidth && height === this.viewHeight)) return;
    this.viewWidth = width;
    this.viewHeight = height;
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.fitPose();
  }

  tick() {
    if (!this.running) return;
    requestAnimationFrame(this.tick);
    this.resize();
    this.renderer.render(this.scene, this.camera);
    this.onFrame?.();
  }

  dispose() {
    this.running = false;
    this.renderer.dispose();
  }
}
