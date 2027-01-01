// Draws both men of a 3D move into one picture, moment by moment, for the 2D ring to show.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { shearHeldProjection } from '../stage/heldMatProjection';
import { MATCH_STAGE_TURN } from './matchAngle';
import { filePlayback, type FileCombatState } from './fromFile/matchPlayback';
import { bodyCapsules } from './fromFile/capsules';
import {
  pairCanvasCentre,
  projectedPairBounds,
  samplePairEnvelope,
  type PairBoundsX,
  type PairEnvelope,
} from './pairBounds';
import { bindMatchProfile } from './fromFile/matchProfileCache';
import { releaseClonedSkins } from './cloneResources';
import { propLayer } from './fromFile/propLayer';
import { Skeleton } from './fromFile/skeleton';
import type { Move, Result } from '../../data/moveFile/move';
import { light } from './style';
import { loadMen, loadModels } from './models';
import type { Object3D } from 'three';
import { NATIVE_ATLAS_PX_PER_METRE } from './modelScale';

/** Pixels of the picture to a metre of ring. */
export const PX_PER_METRE = NATIVE_ATLAS_PX_PER_METRE;
export const PAIR_W = 832;
export const PAIR_H = 512;
/** The mat, from the bottom of the picture, in metres. */
export const PAIR_FLOOR = 0.35;

interface Man {
  mixer: any;
  action: any;
  root: any;
  hips: any;
}

export interface PairPlacementFrame {
  ms: number;
  pair: PairEnvelope;
  actor: PairEnvelope;
  target: PairEnvelope;
}

export interface PairScene {
  /** How long the clips run, in ms. */
  length: number;
  /** Authored named pose times in milliseconds, for late-frame sampling. */
  keys?: readonly number[];
  file?: Pick<
    ReturnType<typeof filePlayback>,
    'impact' | 'held' | 'sound' | 'attackerEnds' | 'defenderEnds' | 'lieFaces' | 'facings'
  > & { heldLoopFrom?: number };
  /** Draws that moment onto `canvas` and says where each man's hips are, in metres: along the ring, and up. */
  draw(
    ms: number,
    attackerOffset?: readonly [number, number],
    cameraX?: number,
    fit?: boolean,
    projectedDepthLift?: (a: number, b: number) => number,
    heldMatSlope?: number
  ): {
    a: number;
    b: number;
    up: { a: number; b: number };
    cameraX?: number;
    boundsX?: PairBoundsX;
    depth?: { a: number; b: number };
  };
  /** Copy one actor from the last drawn authored frame, in the same camera coordinates. */
  captureActor?(role: 'attacker' | 'defender'): HTMLCanvasElement | undefined;
  /** Compute the actual paired clip envelope without painting frames. */
  placementBounds?(): PairEnvelope | undefined;
  placementStart?(): { a: number; b: number };
  capsulesAt?(ms: number): readonly import('../../data/moveFile/clipping').Capsule[];
  /** Actual paired and receiver extents at the same sampled authored moments. */
  placementFrames?(): readonly PairPlacementFrame[];
  dispose(): void;
}

let renderer: any;
const graphicsListeners = new Set<() => void>();

/** A lost Three WebGL context returns silently from render(); that is not a rendered frame. */
export function pairGraphicsAvailable(): boolean {
  return !renderer || !renderer.getContext().isContextLost();
}

export function watchPairGraphics(listener: () => void): () => void {
  graphicsListeners.add(listener);
  return () => {
    graphicsListeners.delete(listener);
  };
}

function graphicsChanged(): void {
  for (const listener of graphicsListeners) listener();
}

/** `defender` is left out on a miss: only the attacker swings. */
export async function pairScene(
  canvas: HTMLCanvasElement,
  move: string,
  attacker: string,
  defender: string | null,
  authored?: { move: Move; result: Result; state?: FileCombatState }
): Promise<PairScene | null> {
  const models = await (authored ? loadMen() : loadModels());
  const { THREE, clone } = models.api;
  if (!authored && (!models.clips[`${move}_A`] || !models.clips[`${move}_B`])) return null;
  const ids = defender === null ? [attacker] : [attacker, defender];
  const acquired = await Promise.allSettled(ids.map((id) => models.acquire(id)));
  const leases = acquired.flatMap((entry) => (entry.status === 'fulfilled' ? [entry.value] : []));
  const roots: Object3D[] = [];
  let released = false;
  const release = () => {
    if (released) return;
    released = true;
    for (const root of roots) releaseClonedSkins(root);
    for (const lease of leases) lease.release();
    renderer?.renderLists.dispose();
  };
  const rejected = acquired.find((entry) => entry.status === 'rejected');
  if (rejected?.status === 'rejected') {
    release();
    throw rejected.reason;
  }
  const sources = new Map(ids.map((id, i) => [id, leases[i].source]));
  const cloneMan = (id: string): Object3D => {
    const root: Object3D = clone(sources.get(id));
    roots.push(root);
    return root;
  };
  try {
    if (!renderer) {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        preserveDrawingBuffer: true,
      });
      renderer.domElement.addEventListener('webglcontextlost', graphicsChanged);
      renderer.domElement.addEventListener('webglcontextrestored', graphicsChanged);
    }
    const scene = new THREE.Scene();
    light(THREE, scene);
    const half = PAIR_W / PX_PER_METRE / 2;
    const tall = PAIR_H / PX_PER_METRE;
    const camera = new THREE.OrthographicCamera(-half, half, tall - PAIR_FLOOR, -PAIR_FLOOR, 0.1, 30);
    camera.position.set(0, 0, 10);
    const stage = new THREE.Group();
    stage.rotation.y = MATCH_STAGE_TURN;
    scene.add(stage);

    const paint = () => {
      if (!pairGraphicsAvailable()) return;
      renderer.setSize(PAIR_W, PAIR_H, false);
      renderer.setClearColor(0x000000, 0);
      renderer.render(scene, camera);
      // Do not clear the last good pair surface if WebGL lost its context while drawing.
      if (!pairGraphicsAvailable()) return;
      const ctx = canvas.getContext('2d')!;
      ctx.clearRect(0, 0, PAIR_W, PAIR_H);
      ctx.drawImage(renderer.domElement, 0, 0);
    };
    if (authored) {
      // Keep the solver's world axes unchanged. Angle the camera rather than the skeleton parents.
      stage.rotation.y = 0;
      camera.position.set(-Math.sin(MATCH_STAGE_TURN) * 10, 0, Math.cos(MATCH_STAGE_TURN) * 10);
      camera.lookAt(0, 0, 0);
      const load = async (id: string) => {
        const source = sources.get(id);
        if (!source) throw Error('Model lease missing: ' + id);
        const man = new Skeleton(THREE, cloneMan(id));
        const { radii } = bindMatchProfile(source, man, THREE);
        return { man, radii };
      };
      const [{ man: a, radii: ar }, { man: b, radii: br }] = await Promise.all([
        load(attacker),
        load(defender ?? attacker),
      ]);
      const placement = new THREE.Group();
      placement.add(a.holder);
      const defenderPlacement = new THREE.Group();
      defenderPlacement.add(b.holder);
      // An internal solo transition may use a hidden second solver skeleton. Never draw it.
      defenderPlacement.visible = defender !== null;
      stage.add(placement, defenderPlacement);
      const men = { attacker: a, defender: b };
      const motion = filePlayback(men, authored.move, authored.result, authored.state);
      const props = authored.result.props.length ? propLayer(THREE, stage) : undefined;
      const keys = authored.result.poses.map((pose) => pose.seconds * 1000);
      const capsules = () => [
        ...bodyCapsules('attacker', men.attacker, ar),
        ...(defender === null ? [] : bodyCapsules('defender', men.defender, br)),
      ];
      return {
        length: motion.length,
        keys,
        placementStart() {
          const { a, b } = motion.draw(0);
          const cos = Math.cos(MATCH_STAGE_TURN),
            sin = Math.sin(MATCH_STAGE_TURN);
          return { a: cos * a[0] + sin * a[2], b: cos * b[0] + sin * b[2] };
        },
        placementBounds() {
          return samplePairEnvelope(motion.length, keys, (ms) => {
            motion.draw(ms);
            return capsules();
          });
        },
        placementFrames() {
          const times = new Set([0, motion.length, ...keys]);
          for (let ms = 0; ms < motion.length; ms += 1000 / 30) times.add(ms);
          return [...times]
            .sort((a, b) => a - b)
            .flatMap((ms) => {
              motion.draw(ms);
              const all = capsules();
              const pair = samplePairEnvelope(0, [], () => all);
              const target = samplePairEnvelope(0, [], () => all.filter((cap) => cap.who === 'defender'));
              const actor = samplePairEnvelope(0, [], () => all.filter((cap) => cap.who === 'attacker'));
              return pair && actor && target ? [{ ms, pair, actor, target }] : [];
            });
        },
        capsulesAt(ms) {
          motion.draw(ms);
          return capsules();
        },
        file: motion,
        draw(ms, attackerOffset = [0, 0], cameraX = 0, fit = false, projectedDepthLift, matSlope) {
          placement.position.set(0, 0, 0);
          placement.updateMatrixWorld(true);
          const { a, b } = motion.draw(ms);
          const cos = Math.cos(MATCH_STAGE_TURN);
          const sin = Math.sin(MATCH_STAGE_TURN);
          const [offsetX, offsetY] = attackerOffset;
          placement.position.set(offsetX * cos, offsetY, offsetX * sin);
          placement.updateMatrixWorld(true);
          const boundsX = fit ? projectedPairBounds(capsules()) : undefined;
          const centre = boundsX ? pairCanvasCentre(boundsX, cameraX, half) : cameraX;
          camera.position.set(-sin * 10 + centre * cos, 0, cos * 10 + centre * sin);
          props?.draw(men, authored.result, Math.max(0, Math.min(ms, motion.length)) / 1000);
          camera.updateProjectionMatrix();
          if (matSlope) {
            shearHeldProjection(camera.projectionMatrix.elements, matSlope, 10);
            camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
          }
          // Pair rendering is orthographic. Only an explicit traversal needs the
          // actor's projected mat-line offset relative to the receiver.
          const da = -sin * a[0] + cos * a[2];
          const db = -sin * b[0] + cos * b[2];
          placement.position.y += projectedDepthLift?.(da, db) ?? 0;
          placement.updateMatrixWorld(true);
          paint();
          placement.position.y = offsetY;
          placement.updateMatrixWorld(true);
          return {
            a: cos * a[0] + sin * a[2] + offsetX,
            b: cos * b[0] + sin * b[2],
            up: { a: a[1] + offsetY, b: b[1] },
            depth: { a: -sin * a[0] + cos * a[2], b: -sin * b[0] + cos * b[2] },
            cameraX: centre,
            boundsX,
          };
        },
        captureActor(role) {
          // A held prop is not part of a wrestler's rest pose. Keep the normal support fallback.
          if (props || !pairGraphicsAvailable()) return;
          const output = document.createElement('canvas');
          output.width = PAIR_W;
          output.height = PAIR_H;
          const ctx = output.getContext('2d');
          if (!ctx) return;
          const oldA = placement.visible,
            oldB = defenderPlacement.visible;
          try {
            placement.visible = role === 'attacker';
            defenderPlacement.visible = role === 'defender';
            renderer.render(scene, camera);
            if (!pairGraphicsAvailable()) return;
            ctx.drawImage(renderer.domElement, 0, 0);
            return output;
          } finally {
            placement.visible = oldA;
            defenderPlacement.visible = oldB;
          }
        },
        dispose() {
          props?.dispose();
          stage.remove(placement, defenderPlacement);
          release();
        },
      };
    }
    const man = async (id: string, side: 'A' | 'B'): Promise<Man> => {
      const root = cloneMan(id);
      let hips: any;
      root.traverse((o: any) => {
        if (o.isMesh) o.frustumCulled = false;
        if (!hips && o.isBone && /hips|pelvis/i.test(o.name)) hips = o;
      });
      stage.add(root);
      const mixer = new THREE.AnimationMixer(root);
      const action = mixer.clipAction(models.clips[`${move}_${side}`]);
      action.setLoop(THREE.LoopOnce, 1);
      action.clampWhenFinished = true;
      action.play();
      return { mixer, action, root, hips };
    };
    const a = await man(attacker, 'A');
    const b = defender === null ? null : await man(defender, 'B');
    const men = b ? [a, b] : [a];
    const at = new THREE.Vector3();

    return {
      length: Math.max(...men.map((m) => m.action.getClip().duration)) * 1000,
      draw(ms) {
        for (const m of men) {
          m.action.time = Math.min(ms / 1000, m.action.getClip().duration - 0.001);
          m.mixer.update(0);
        }
        paint();
        const where = (m: Man | null) => {
          if (!m) return { x: 0, y: 1 };
          const p = (m.hips ?? m.root).getWorldPosition(at);
          return { x: p.x, y: p.y };
        };
        const [wa, wb] = [where(a), where(b)];
        return { a: wa.x, b: wb.x, up: { a: wa.y, b: wb.y } };
      },
      dispose() {
        for (const m of men) {
          m.mixer.stopAllAction();
          stage.remove(m.root);
        }
        release();
      },
    };
  } catch (error) {
    release();
    throw error;
  }
}
