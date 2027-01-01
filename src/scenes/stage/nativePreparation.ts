import { matchFiles, resultOf } from '../../data/moveFile/catalogue';
import type { Move } from '../../data/moveFile/move';
import { pairScene, type PairScene } from '../three/pairRenderer';
import type { PairEnvelope } from '../three/pairBounds';
import { stagePixelsPerMetre } from '../three/modelScale';
import { entryDirection, fitLiveEntry } from './nativeEntry';
import { fitNativePlacement, nativeUsesRingAnchors } from './nativeRingFit';
import type { PlayOptions, RingGeometry } from './types';
import type { CombatUnit } from '../BattleScene';

type NativeActor = Pick<CombatUnit, 'outCold' | 'team' | 'unitScale' | 'homeY'> & {
  appearance: Pick<CombatUnit['appearance'], 'model'>;
} & Partial<Pick<CombatUnit, 'sprite' | 'stance' | 'spatialContinuity'>>;
export interface NativeRequest extends Pick<PlayOptions, 'outcome' | 'defenderKnockout' | 'fitRing' | 'internalFile'> {
  move: Pick<PlayOptions['move'], 'id'>;
  attacker: NativeActor;
  target: NativeActor;
}

export function nativeFile(o: NativeRequest): Move | undefined {
  return o.internalFile ?? matchFiles.get(o.move.id);
}

export function authoredPlacementRequired(o: NativeRequest, ring: RingGeometry): boolean {
  const file = nativeFile(o);
  const result = file && resultOf(file, o.outcome);
  return Boolean(o.fitRing !== false && ring.interiorAt && file && result && !nativeUsesRingAnchors(file, result));
}

export function loadNativeScene(canvas: HTMLCanvasElement, o: NativeRequest) {
  const file = nativeFile(o);
  const result = file && resultOf(file, o.outcome);
  const solo = !file && o.outcome === 'dodge';
  return pairScene(
    canvas,
    o.move.id,
    o.attacker.appearance.model,
    solo ? null : o.target.appearance.model,
    file && result
      ? {
          move: file,
          result,
          state: {
            attackerOutCold: o.attacker.outCold,
            defenderOutCold: o.target.outCold,
            defenderKnockout: o.defenderKnockout,
          },
        }
      : undefined
  ).catch((error) => (console.error('3D move unavailable:', error), null));
}

interface Prepared {
  request: NativeRequest;
  file: Move;
  scene: PairScene;
  bounds: PairEnvelope;
}
const same = (a: NativeRequest, b: NativeRequest) =>
  a.move.id === b.move.id && a.attacker === b.attacker && a.target === b.target && a.outcome === b.outcome;

export interface NativeGeometry {
  bounds: PairEnvelope;
  start?: { a: number; b: number };
}
export type PlacementVerdict = 'fits' | 'no-room' | 'unknown';

const geometryKey = (o: NativeRequest) =>
  JSON.stringify([
    o.outcome,
    o.attacker.appearance.model,
    o.target.appearance.model,
    o.attacker.outCold,
    o.target.outCold,
    Boolean(o.defenderKnockout),
  ]);

/** Same ground-anchor fit and direction as planNativePlacement; no render,
 * actor mutation, damage roll or speculative rejection of unknown geometry. */
export function currentGroundedFit(o: NativeRequest, ring: RingGeometry, geometry: NativeGeometry): PlacementVerdict {
  const file = nativeFile(o);
  const a = o.attacker,
    t = o.target;
  if (
    file?.category !== 'ground' ||
    !authoredPlacementRequired(o, ring) ||
    !a.spatialContinuity ||
    !t.spatialContinuity ||
    a.stance !== 'up' ||
    t.stance !== 'down' ||
    !a.sprite ||
    !t.sprite ||
    !geometry.start
  )
    return 'unknown';
  const rootA = { x: a.sprite.x, y: a.sprite.y, stance: a.stance };
  const rootB = { x: t.sprite.x, y: t.sprite.y, stance: t.stance };
  const metre = stagePixelsPerMetre(a.unitScale);
  const dir = entryDirection(rootA, rootB, geometry.start, a.team === 'player' ? 1 : -1);
  const fit = fitLiveEntry(rootA, rootB, geometry.start, metre, dir, ring, geometry.bounds);
  if (!fit) return 'no-room';
  // Internal ordinary covers additionally require the receiver's exact anchor.
  if (
    o.internalFile &&
    (Math.abs(fit.origin + dir * geometry.start.b * metre - rootB.x) >= 0.001 || Math.abs(fit.floor - rootB.y) >= 0.001)
  )
    return 'no-room';
  return 'fits';
}

/** One prepared pair is reused for its action; lightweight CPU geometry is
 * separately bounded and cached by real source cast and pose context. */
export class NativePreparation {
  private prepared?: Prepared;
  private disposed = false;
  private geometry = new WeakMap<Move, Map<string, NativeGeometry | null>>();
  private pending = new WeakMap<Move, Map<string, Promise<void>>>();
  private tail = Promise.resolve();

  constructor(private load: (o: NativeRequest) => Promise<PairScene | null>) {}

  private geometryFor(file: Move) {
    let map = this.geometry.get(file);
    if (!map) {
      map = new Map();
      this.geometry.set(file, map);
    }
    return map;
  }

  private readGeometry(scene: PairScene, cached?: NativeGeometry | null): NativeGeometry | undefined {
    const bounds = cached?.bounds ?? scene.placementBounds?.();
    if (!bounds) return;
    return { bounds, start: cached?.start ?? scene.placementStart?.() };
  }

  verdict(o: NativeRequest, ring: RingGeometry): PlacementVerdict {
    const file = nativeFile(o);
    const geometry = file && this.geometry.get(file)?.get(geometryKey(o));
    return geometry ? currentGroundedFit(o, ring, geometry) : 'unknown';
  }

  cachedBounds(o: NativeRequest): PairEnvelope | undefined {
    const file = nativeFile(o);
    return file ? this.geometry.get(file)?.get(geometryKey(o))?.bounds : undefined;
  }

  /** Queue once per cast/clip context. Source rigs are measured serially and
   * disposed immediately, with no painting or change to the prepared action. */
  warm(o: NativeRequest, ring: RingGeometry): Promise<void> | undefined {
    const file = nativeFile(o);
    if (this.disposed || !file || file.category !== 'ground' || !authoredPlacementRequired(o, ring)) return;
    const key = geometryKey(o);
    const map = this.geometryFor(file);
    if (map.has(key)) return;
    let pending = this.pending.get(file);
    if (!pending) {
      pending = new Map();
      this.pending.set(file, pending);
    }
    const existing = pending.get(key);
    if (existing) return existing;
    // The queued CPU measurement owns its cast and unconscious-state
    // context even if the player acts before this job reaches the front.
    const snapshot: NativeRequest = {
      ...o,
      attacker: { ...o.attacker, appearance: { ...o.attacker.appearance } },
      target: { ...o.target, appearance: { ...o.target.appearance } },
    };
    const work = this.tail
      .then(async () => {
        if (this.disposed || map.has(key)) {
          pending.delete(key);
          return;
        }
        let scene: PairScene | null = null;
        try {
          scene = await this.load(snapshot);
          if (!this.disposed && scene) map.set(key, this.readGeometry(scene) ?? null);
        } finally {
          scene?.dispose();
          if (!map.has(key)) map.set(key, null);
          pending.delete(key);
        }
      })
      .catch(() => {
        map.set(key, null);
        pending.delete(key);
      });
    pending.set(key, work);
    this.tail = work;
    return work;
  }

  async check(o: NativeRequest, ring: RingGeometry): Promise<boolean> {
    this.clear();
    if (!authoredPlacementRequired(o, ring)) return true;
    const file = nativeFile(o);
    const rope = ring.interiorAt?.(o.target.homeY);
    if (!file || !rope) return true;
    if (this.verdict(o, ring) === 'no-room') return false;
    const scene = await this.load(o);
    if (!scene) return true;
    if (this.disposed) {
      scene.dispose();
      return new Promise<boolean>(() => {});
    }
    const key = geometryKey(o);
    const byCast = this.geometryFor(file);
    const geometry = this.readGeometry(scene, byCast.get(key));
    if (!geometry) {
      scene.dispose();
      return true;
    }
    byCast.set(key, geometry);
    const metre = stagePixelsPerMetre(o.attacker.unitScale);
    const dir = o.attacker.team === 'player' ? 1 : -1;
    const current = currentGroundedFit(o, ring, geometry);
    if (
      current === 'no-room' ||
      (current === 'unknown' && fitNativePlacement(0, o.target.homeY, metre, dir, ring, geometry.bounds) === undefined)
    ) {
      scene.dispose();
      return false;
    }
    this.prepared = { request: o, file, scene, bounds: geometry.bounds };
    return true;
  }

  take(o: NativeRequest): Prepared | undefined {
    const entry = this.prepared;
    this.prepared = undefined;
    if (entry && same(entry.request, o) && entry.file === nativeFile(o)) return entry;
    entry?.scene.dispose();
    return undefined;
  }

  clear(): void {
    this.prepared?.scene.dispose();
    this.prepared = undefined;
  }

  dispose(): void {
    this.disposed = true;
    this.clear();
  }
}
