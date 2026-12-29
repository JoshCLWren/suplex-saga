// Joint handles over the two rigs: pick a joint and drag to turn it, or move / turn a whole man.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/+esm';
import { axisAngle, multiply } from './model.js';

export const JOINTS = [
  'Head',
  'neck_01',
  'spine_03',
  'spine_02',
  'spine_01',
  'pelvis',
  'clavicle_l',
  'clavicle_r',
  'upperarm_l',
  'upperarm_r',
  'lowerarm_l',
  'lowerarm_r',
  'hand_l',
  'hand_r',
  'thigh_l',
  'thigh_r',
  'calf_l',
  'calf_r',
  'foot_l',
  'foot_r',
  'ball_l',
  'ball_r',
];

const COLORS = { A: 0xffcb3d, B: 0x6fb7ff, on: 0xffffff };
const PICK_PX = 22;

export class Handles {
  constructor(stage, canvas, callbacks) {
    this.stage = stage;
    this.canvas = canvas;
    this.callbacks = callbacks;
    this.tool = 'joint';
    this.who = 'A';
    this.handles = [];
    this.selected = null;
    this.drag = null;
    this.group = new THREE.Group();
    stage.scene.add(this.group);
    const geo = new THREE.SphereGeometry(1, 12, 10);
    for (const man of stage.men) {
      for (const name of JOINTS) {
        const bone = man.bones.find((b) => b.name === name);
        if (!bone) continue;
        const mesh = new THREE.Mesh(
          geo,
          new THREE.MeshBasicMaterial({ color: COLORS[man.who], transparent: true, opacity: 0.85, depthTest: false })
        );
        mesh.renderOrder = 10;
        this.group.add(mesh);
        this.handles.push({ who: man.who, bone, mesh, name });
      }
    }
    canvas.addEventListener('pointerdown', (e) => this.down(e));
    canvas.addEventListener('pointermove', (e) => this.move(e));
    canvas.addEventListener('pointerup', (e) => this.up(e));
    canvas.addEventListener('pointercancel', (e) => this.up(e));
  }

  setTool(tool) {
    this.tool = tool;
  }

  setWho(who) {
    this.who = who;
  }

  pointer(e) {
    const rect = this.canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  pick(px, py) {
    const rect = this.canvas.getBoundingClientRect();
    let best = null;
    let bestDist = PICK_PX;
    const v = new THREE.Vector3();
    for (const handle of this.handles) {
      if (handle.who !== this.who) continue;
      handle.bone.getWorldPosition(v);
      v.project(this.stage.camera);
      const x = ((v.x + 1) / 2) * rect.width;
      const y = ((1 - v.y) / 2) * rect.height;
      const d = Math.hypot(x - px, y - py);
      if (d < bestDist) {
        bestDist = d;
        best = handle;
      }
    }
    return best;
  }

  groundHit(px, py) {
    const rect = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2((px / rect.width) * 2 - 1, -(py / rect.height) * 2 + 1);
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, this.stage.camera);
    const hit = new THREE.Vector3();
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    return ray.ray.intersectPlane(plane, hit) ? hit : null;
  }

  down(e) {
    this.canvas.setPointerCapture?.(e.pointerId);
    const p = this.pointer(e);
    if (this.tool === 'joint') {
      const handle = this.pick(p.x, p.y);
      this.selected = handle;
      if (!handle) return;
      this.who = handle.who;
      const parentWorld = new THREE.Quaternion();
      handle.bone.parent.getWorldQuaternion(parentWorld);
      this.drag = {
        handle,
        px: p.x,
        py: p.y,
        startWorld: handle.bone.getWorldQuaternion(new THREE.Quaternion()),
        parentWorld,
      };
      this.callbacks.onStart?.();
      e.preventDefault();
      return;
    }
    if (this.tool === 'move') {
      const hit = this.groundHit(p.x, p.y);
      if (!hit) return;
      this.drag = { startHit: hit, px: p.x, py: p.y, startRoot: this.stage.man(this.who).armature.position.clone() };
      this.callbacks.onStart?.();
      e.preventDefault();
      return;
    }
    if (this.tool === 'turn') {
      this.drag = {
        px: p.x,
        py: p.y,
        startQuat: this.stage.man(this.who).armature.quaternion.clone(),
      };
      this.callbacks.onStart?.();
      e.preventDefault();
    }
  }

  move(e) {
    if (!this.drag) return;
    const p = this.pointer(e);
    const h = this.canvas.clientHeight || 1;
    const camera = this.stage.camera;
    const dx = (p.x - this.drag.px) / h;
    const dy = (p.y - this.drag.py) / h;
    if (this.tool === 'joint') {
      const right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
      const up = new THREE.Vector3(0, 1, 0);
      const qh = axisAngle(up.toArray(), dx * 3.4);
      const qv = axisAngle(right.toArray(), dy * 3.4);
      const world = multiply(multiply(qv, qh), this.drag.startWorld.toArray());
      const parent = this.drag.parentWorld.toArray();
      const inverted = [-parent[0], -parent[1], -parent[2], parent[3]];
      this.drag.handle.bone.quaternion.fromArray(multiply(inverted, world));
    } else if (this.tool === 'move') {
      const hit = this.groundHit(p.x, p.y);
      if (!hit) return;
      const armature = this.stage.man(this.who).armature;
      armature.position.set(
        this.drag.startRoot.x + (hit.x - this.drag.startHit.x),
        this.drag.startRoot.y,
        this.drag.startRoot.z + (hit.z - this.drag.startHit.z)
      );
    } else if (this.tool === 'turn') {
      const armature = this.stage.man(this.who).armature;
      armature.quaternion.fromArray(multiply(axisAngle([0, 1, 0], dx * 3.4), this.drag.startQuat.toArray()));
    }
    this.callbacks.onDrag?.();
    this.stage.scene.updateMatrixWorld(true);
  }

  up(e) {
    if (!this.drag) return;
    this.drag = null;
    this.canvas.releasePointerCapture?.(e.pointerId);
    this.callbacks.onEnd?.();
  }

  update() {
    const camera = this.stage.camera;
    const height = this.canvas.clientHeight || 1;
    const half = Math.tan((camera.fov * Math.PI) / 360);
    const pos = new THREE.Vector3();
    const active = this.tool === 'joint';
    for (const handle of this.handles) {
      handle.mesh.visible = active && handle.who === this.who;
      if (!handle.mesh.visible) continue;
      handle.bone.getWorldPosition(pos);
      handle.mesh.position.copy(pos);
      const dist = pos.distanceTo(camera.position);
      const radius = 2 * dist * half * (5 / height);
      handle.mesh.scale.setScalar(radius);
      const on = handle === this.selected;
      handle.mesh.material.color.setHex(on ? COLORS.on : COLORS[handle.who]);
      handle.mesh.material.opacity = handle.who === this.who || on ? 0.9 : 0.45;
    }
  }
}
