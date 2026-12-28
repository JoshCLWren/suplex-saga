// Supplemental live 3D match actors. The rules still decide results; this module only presents the events.
// Uses the same painted rig as the two wrestlers, with script-generated clothing for officials/managers.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { MANAGERS } from '../../data/roster';
import type { WrestlerAppearance } from '../../types/appearance';
import type { Bounds } from './moveFrames';

export type PresentationKind =
  'pin' | 'pin-release' | 'throw' | 'throw-launch' | 'throw-held' | 'outside' | 'run-in-hit';
export interface MatchActorOptions {
  THREE: any;
  scene: any;
  clone: (object: any) => any;
  templates: any[];
  clips: Record<string, any>;
  present: (kind: PresentationKind, player: boolean, phase?: number) => void;
  applyLook?: (root: any, look: WrestlerAppearance) => Promise<void>;
}

type Role = 'referee' | 'manager' | 'run-in';
interface Actor {
  wrapper: any;
  root: any;
  mixer: any;
  materials: any[];
  action: any;
  overlay: { bone: any; original: any }[];
  gesture?: { kind: string; until: number };
  motion?: { from: number; to: number; elapsed: number; length: number; exit: boolean };
}
const REF_HOME = -1.05;
const MANAGER_Z = -2.82; // far apron, outside the 2.6m ring radius
const ROLE_HEIGHT = 1.8;

export function actorBounds(x: number, z: number, y = 0): Bounds {
  return { minX: x - 0.48, maxX: x + 0.48, minY: y, maxY: y + ROLE_HEIGHT, minZ: z - 0.38, maxZ: z + 0.38 };
}

export function runInRoute(victimIsPlayer: boolean): { start: number; near: number } {
  return victimIsPlayer ? { start: -2.85, near: -0.92 } : { start: 2.85, near: 0.92 };
}

function union(a: Bounds, b: Bounds): Bounds {
  return {
    minX: Math.min(a.minX, b.minX),
    maxX: Math.max(a.maxX, b.maxX),
    minY: Math.min(a.minY, b.minY),
    maxY: Math.max(a.maxY, b.maxY),
    minZ: Math.min(a.minZ, b.minZ),
    maxZ: Math.max(a.maxZ, b.maxZ),
  };
}

/** Colour the visible clothes in the skinned model's rest space. No shared material or texture is mutated. */
function costume(THREE: any, root: any, role: Role, color: number): any[] {
  const materials: any[] = [];
  const accent = new THREE.Color(color);
  const rgb = `vec3(${accent.r.toFixed(5)},${accent.g.toFixed(5)},${accent.b.toFixed(5)})`;
  root.traverse((mesh: any) => {
    if (!mesh.isSkinnedMesh || !mesh.geometry?.attributes?.position) return;
    if (mesh.name.toLowerCase().includes('hair')) {
      if (role === 'referee') mesh.visible = false;
      return;
    }
    mesh.geometry.computeBoundingBox();
    const box = mesh.geometry.boundingBox;
    if (!box) return;
    const h = Math.max(0.001, box.max.y - box.min.y);
    // Exported painted GLB is Y-up, Z-lateral, X-depth in mesh rest space.
    const w = Math.max(0.001, box.max.z - box.min.z);
    const center = (box.min.z + box.max.z) / 2;
    // Preserve the existing painted base and add fabric tint only to selected rest-space regions.
    const recolour = (mat: any) => {
      if (
        !mat?.map ||
        (!mat.isMeshBasicMaterial && !mat.isMeshStandardMaterial) ||
        !String(mat.name).includes('SuperHero_Male')
      )
        return mat;
      const copy = mat.clone();
      materials.push(copy);
      copy.customProgramCacheKey = () => `match-costume-${role}-${color}-${center}-${h}-${w}`;
      copy.onBeforeCompile = (shader: any) => {
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', '#include <common>\nvarying vec3 roleRest;')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\nroleRest = position;');
        const stripe =
          role === 'referee'
            ? 'mix(vec3(0.035),vec3(0.86),step(0.5,fract((roleRest.z - roleCX) / roleW * 27.0)))'
            : rgb;
        const shirt =
          role === 'run-in'
            ? 'float roleShirt = step(0.44,roleY)*step(roleY,0.55)*step(roleX,0.26);'
            : 'float roleShirt = step(0.49,roleY)*step(roleY,0.83)*step(roleX,0.25);';
        const pants =
          role === 'run-in'
            ? 'float rolePants = step(roleY,0.23);'
            : 'float rolePants = step(0.06,roleY)*step(roleY,0.49);';
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <common>', '#include <common>\nvarying vec3 roleRest;')
          .replace(
            '#include <map_fragment>',
            `#include <map_fragment>
            float roleH = ${h.toFixed(5)};
            float roleW = ${w.toFixed(5)};
            float roleCX = ${center.toFixed(5)};
            float roleY = (roleRest.y - ${box.min.y.toFixed(5)}) / roleH;
            float roleX = abs(roleRest.z - roleCX) / roleW;
            ${shirt}
            ${pants}
            float roleLight = clamp(dot(diffuseColor.rgb, vec3(0.299,0.587,0.114))*1.45+0.25,0.3,1.0);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.045,0.05,0.07)*roleLight, rolePants);
            diffuseColor.rgb = mix(diffuseColor.rgb, ${stripe}*roleLight, roleShirt);
          `
          );
      };
      copy.needsUpdate = true;
      return copy;
    };
    mesh.material = Array.isArray(mesh.material) ? mesh.material.map(recolour) : recolour(mesh.material);
  });
  return materials;
}

export class MatchActors {
  private readonly referee: Actor;
  private managers: [Actor | null, Actor | null] = [null, null];
  private managerIds: [string | null, string | null] = [null, null];
  private intruder: Actor | null = null;
  private victimIsPlayer = true;
  private pinPlayer = true;
  private pinning = false;
  private count = 0;
  private countRaised = false;
  private countUntil = 0;
  private disposed = false;
  private elapsed = 0;

  constructor(private options: MatchActorOptions) {
    this.referee = this.make('referee', 0xffffff, 1);
    this.referee.wrapper.position.set(0, 0, REF_HOME);
    this.play(this.referee, 'Idle_Loop', true);
  }

  private make(role: Role, color: number, template = 0): Actor {
    const { THREE, scene, clone, templates } = this.options;
    const root = clone(templates[template] ?? templates[0]);
    root.traverse((obj: any) => {
      if (obj.isMesh) obj.frustumCulled = false;
    });
    const materials = costume(THREE, root, role, color);
    const wrapper = new THREE.Group();
    wrapper.name = `match-${role}`;
    wrapper.add(root);
    wrapper.scale.setScalar(role === 'referee' ? 0.91 : role === 'manager' ? 0.9 : 1);
    scene.add(wrapper);
    return { wrapper, root, mixer: new THREE.AnimationMixer(root), action: null, materials, overlay: [] };
  }

  private remove(actor: Actor): void {
    actor.mixer.stopAllAction();
    actor.mixer.uncacheRoot(actor.root);
    this.options.scene.remove(actor.wrapper);
    actor.materials.forEach((material) => material.dispose());
  }

  private restoreOverlay(actor: Actor): void {
    for (const { bone, original } of actor.overlay) bone.quaternion.copy(original);
    actor.overlay = [];
  }

  private rotate(actor: Actor, name: string, angle: number): void {
    const bone = actor.root.getObjectByName(name);
    if (!bone?.isBone) return;
    actor.overlay.push({ bone, original: bone.quaternion.clone() });
    bone.rotateX(angle);
  }

  private play(actor: Actor, name: string, repeat = false, holdLast = false): void {
    this.restoreOverlay(actor);
    const clip = this.options.clips[name] ?? this.options.clips.Idle_Loop;
    if (!clip) return;
    actor.mixer.stopAllAction();
    const action = actor.mixer.clipAction(clip);
    action.reset();
    action.setLoop(repeat ? this.options.THREE.LoopRepeat : this.options.THREE.LoopOnce, repeat ? Infinity : 1);
    action.clampWhenFinished = !repeat;
    action.play();
    if (holdLast) {
      action.time = Math.max(0, clip.duration - 0.01);
      action.paused = true;
      actor.mixer.update(0);
    }
    actor.action = action;
  }

  setManagers(ids: [string | null | undefined, string | null | undefined]): void {
    for (const index of [0, 1] as const) {
      const id = ids[index] ?? null;
      if (id === this.managerIds[index]) continue;
      const previous = this.managers[index];
      if (previous) this.remove(previous);
      this.managers[index] = null;
      this.managerIds[index] = id;
      const manager = MANAGERS.find((m) => m.id === id);
      if (!manager) continue;
      const actor = this.make('manager', Number.parseInt(manager.accentColor.replace('#', ''), 16), index);
      actor.wrapper.position.set(index === 0 ? -1.1 : 1.1, -0.46, MANAGER_Z);
      actor.wrapper.rotation.y = index === 0 ? 0 : Math.PI;
      this.play(actor, 'Idle_Loop', true);
      this.managers[index] = actor;
    }
  }

  managerAct(player: boolean, action: string): void {
    const actor = this.managers[player ? 0 : 1];
    if (!actor) return;
    const clip = action === 'jab' || action === 'knux' ? 'Punch_Jab' : 'Idle_Loop';
    this.play(actor, clip, clip === 'Idle_Loop');
    actor.gesture = { kind: action, until: this.elapsed + 1.2 };
  }

  beginPin(player: boolean): void {
    this.pinning = true;
    this.pinPlayer = player;
    this.referee.wrapper.position.set(player ? 0.87 : -0.87, 0, -0.58);
    this.referee.wrapper.rotation.y = player ? Math.PI : 0;
    this.play(this.referee, 'Sitting_Enter', false, true);
    this.options.present('pin', player);
  }

  prepareCount(n: number): void {
    this.count = n;
    this.countRaised = true;
    this.countUntil = this.elapsed + 0.62;
  }

  countPin(n: number): void {
    this.count = n;
    this.countRaised = false;
    this.countUntil = this.elapsed + 0.23;
  }

  endPin(hold = false): void {
    const player = this.pinPlayer;
    this.pinning = false;
    this.countRaised = false;
    this.countUntil = 0;
    this.referee.wrapper.position.set(0, 0, REF_HOME);
    this.play(this.referee, 'Idle_Loop', true);
    this.options.present('pin-release', player, hold ? 1 : 0);
  }

  beginThrow(player: boolean): void {
    this.options.present('throw', player);
  }

  launchThrow(player: boolean, thrown: boolean): void {
    this.options.present('throw-launch', player, thrown ? 1 : 0);
  }

  completeThrow(player: boolean, thrown: boolean): void {
    this.options.present('throw-held', player, thrown ? 1 : 0);
  }

  setOutside(player: boolean, outside: boolean): void {
    this.options.present('outside', player, outside ? 1 : 0);
  }

  countOut(n: number): void {
    this.prepareCount(n);
  }

  enterRunIn(victimIsPlayer: boolean, look: WrestlerAppearance): void {
    this.exitRunIn(true);
    this.victimIsPlayer = victimIsPlayer;
    const actor = this.make('run-in', Number.parseInt(look.primaryColor.replace('#', ''), 16));
    this.intruder = actor;
    const { start, near } = runInRoute(victimIsPlayer);
    actor.wrapper.position.set(start, 0, 0.38);
    actor.wrapper.rotation.y = victimIsPlayer ? 0 : Math.PI;
    this.play(actor, 'Idle_Loop', true);
    actor.motion = { from: start, to: near, elapsed: 0, length: 0.9, exit: false };
    // The appearance integration is optional until it is merged and verified; never block the run-in event on it.
    void this.options.applyLook?.(actor.root, look).catch(() => undefined);
  }

  hitRunIn(): void {
    if (!this.intruder) return;
    this.play(this.intruder, 'Punch_Jab');
    this.options.present('run-in-hit', this.victimIsPlayer);
  }

  exitRunIn(immediate = false): void {
    const actor = this.intruder;
    if (!actor) return;
    if (immediate) {
      this.remove(actor);
      this.intruder = null;
      return;
    }
    const { start } = runInRoute(this.victimIsPlayer);
    actor.wrapper.rotation.y = this.victimIsPlayer ? Math.PI : 0;
    this.play(actor, 'Idle_Loop', true);
    actor.motion = { from: actor.wrapper.position.x, to: start, elapsed: 0, length: 0.8, exit: true };
  }

  private legStride(actor: Actor, phase: number): void {
    // A small procedural walk cycle for the supplemental rig; standard locomotion clips are not in wrestler.glb.
    for (const [side, sign] of [
      ['l', 1],
      ['r', -1],
    ] as const) {
      this.rotate(actor, 'thigh_' + side, sign * Math.sin(phase) * 0.36);
      this.rotate(actor, 'calf_' + side, Math.max(0, -sign * Math.sin(phase)) * 0.3);
    }
  }

  update(dt: number): void {
    if (this.disposed) return;
    this.elapsed += dt;
    // Restore the underlying animated pose before applying each additive gesture.
    this.restoreOverlay(this.referee);
    this.referee.mixer.update(dt);
    if (this.countUntil > this.elapsed) {
      const raised = this.countRaised ? 0.85 + Math.min(this.count, 3) * 0.05 : this.pinning ? 0.25 : 0.4;
      this.rotate(this.referee, 'upperarm_r', raised);
    }
    for (const manager of this.managers) {
      if (!manager) continue;
      this.restoreOverlay(manager);
      manager.mixer.update(dt);
      const gesture = manager.gesture;
      if (!gesture || gesture.until <= this.elapsed) continue;
      if (gesture.kind === 'clap') {
        const sweep = 0.4 + Math.sin(this.elapsed * 12) * 0.14;
        this.rotate(manager, 'upperarm_l', sweep);
        this.rotate(manager, 'upperarm_r', sweep);
      } else if (gesture.kind === 'argue') {
        this.rotate(manager, 'upperarm_r', 0.82);
        this.rotate(manager, 'lowerarm_r', 0.25 * Math.sin(this.elapsed * 8));
      }
    }
    const actor = this.intruder;
    if (!actor) return;
    this.restoreOverlay(actor);
    actor.mixer.update(dt);
    const motion = actor.motion;
    if (!motion) return;
    motion.elapsed += dt;
    const t = Math.min(1, motion.elapsed / motion.length);
    actor.wrapper.position.x = motion.from + (motion.to - motion.from) * t;
    actor.wrapper.position.y = Math.abs(Math.sin(t * Math.PI * 6)) * 0.025;
    this.legStride(actor, motion.elapsed * 18);
    if (t === 1) {
      actor.wrapper.position.y = 0;
      actor.motion = undefined;
      if (motion.exit) this.exitRunIn(true);
    }
  }

  bounds(): Bounds | null {
    let result: Bounds | null = null;
    for (const actor of [this.referee, ...this.managers, this.intruder]) {
      if (!actor) continue;
      const { x, y, z } = actor.wrapper.position;
      const box = actorBounds(x, z, y);
      result = result ? union(result, box) : box;
    }
    return result;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const actor of [this.referee, ...this.managers, this.intruder]) if (actor) this.remove(actor);
    this.managers = [null, null];
    this.intruder = null;
  }
}

/** Optional until the stage integration is present; avoids a circular BattleScene import. */
export function matchActors(stage: unknown): MatchActors | undefined {
  return (stage as { actors?: MatchActors } | null | undefined)?.actors;
}
