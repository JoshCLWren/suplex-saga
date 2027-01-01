import { matchFiles, resultOf } from '../../data/moveFile/catalogue';
import type { Move } from '../../data/moveFile/move';
import { pairScene, type PairScene } from '../three/pairRenderer';
import type { PairEnvelope } from '../three/pairBounds';
import { stagePixelsPerMetre } from '../three/modelScale';
import { fitNativePlacement, nativeUsesRingAnchors } from './nativeRingFit';
import type { PlayOptions, RingGeometry } from './types';
import type { CombatUnit } from '../BattleScene';

type NativeActor = Pick<CombatUnit, 'outCold' | 'team' | 'unitScale' | 'homeY'> & {
  appearance: Pick<CombatUnit['appearance'], 'model'>;
};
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

/** One prepared pair is reused for its actual playback, never rendered or advanced before the turn. */
export class NativePreparation {
  private prepared?: Prepared;
  private disposed = false;
  private bounds = new WeakMap<Move, Map<string, PairEnvelope>>();

  constructor(private load: (o: NativeRequest) => Promise<PairScene | null>) {}

  async check(o: NativeRequest, ring: RingGeometry): Promise<boolean> {
    this.clear();
    if (!authoredPlacementRequired(o, ring)) return true;
    const file = nativeFile(o);
    const rope = ring.interiorAt?.(o.target.homeY);
    if (!file || !rope) return true;
    const scene = await this.load(o);
    if (!scene) return true; // Existing model-load failure/retry behavior is unchanged.
    if (this.disposed) {
      scene.dispose();
      return new Promise<boolean>(() => {});
    }
    const key = JSON.stringify([
      o.outcome,
      o.attacker.appearance.model,
      o.target.appearance.model,
      o.attacker.outCold,
      o.target.outCold,
      Boolean(o.defenderKnockout),
    ]);
    const cached = this.bounds.get(file);
    const bounds = cached?.get(key) ?? scene.placementBounds?.();
    if (!bounds) {
      scene.dispose();
      return true;
    }
    const byCast = cached ?? new Map<string, PairEnvelope>();
    byCast.set(key, bounds);
    this.bounds.set(file, byCast);
    const metre = stagePixelsPerMetre(o.attacker.unitScale);
    const dir = o.attacker.team === 'player' ? 1 : -1;
    if (fitNativePlacement(0, o.target.homeY, metre, dir, ring, bounds) === undefined) {
      scene.dispose();
      return false;
    }
    this.prepared = { request: o, file, scene, bounds };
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
