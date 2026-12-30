/** Reference diagnostics are estimates. A warning is not proof of a mesh intersection. */
import { clippingWarnings, type Overlap } from '../../src/data/moveFile/clipping';
import type { Move, Result } from '../../src/data/moveFile/move';
import { momentAt, type Size } from '../../src/data/moveFile/sample';
import { bodyCapsules, type WrestlerRadii } from '../../src/scenes/three/fromFile/capsules';
import { setSurfaceProfile } from '../../src/scenes/three/fromFile/modelFit';
import { poseSequence, type Men } from '../../src/scenes/three/fromFile/pose';
import { referenceSkeleton } from './referenceRig';
import { bindFloorPadding, floorWarnings, type FloorWarning } from './referenceFloor';

export interface ScanOptions {
  attackerSize?: Size;
  defenderSize?: Size;
  toleranceMetres?: number;
  radii?: WrestlerRadii;
  scaledReference?: boolean;
}
export interface SampleWarnings {
  outcome: Result['id'];
  seconds: number;
  pose: string;
  warnings: Overlap[];
  floor?: FloorWarning[];
}
/** Samples the authored keys and intervening poses at a maximum of 1/30 s apart.
 * The default rigs are 1.80 m; scaledReference opts into representative bind heights and floor advisories. */
export function* scanMove(move: Move, options: ScanOptions = {}): Generator<SampleWarnings> {
  const a = options.attackerSize ?? 'medium',
    d = options.defenderSize ?? 'medium';
  const men: Men = {
    attacker: referenceSkeleton(options.scaledReference ? a : 'medium'),
    defender: referenceSkeleton(options.scaledReference ? d : 'medium'),
  };
  setSurfaceProfile(men.attacker, options.radii?.attacker ?? {});
  setSurfaceProfile(men.defender, options.radii?.defender ?? {});
  const shapes = () => [
    ...bodyCapsules('attacker', men.attacker, options.radii?.attacker),
    ...bodyCapsules('defender', men.defender, options.radii?.defender),
  ];
  const padding = options.scaledReference ? bindFloorPadding(shapes()) : undefined;
  for (const result of move.results) {
    const draw = poseSequence(
      men,
      (t) => momentAt(move, result, t, a, d),
      move.category,
      result.poses.find((p) => p.id === result.impact?.pose)?.seconds
    );
    for (let i = 0; i < result.poses.length; i++) {
      const key = result.poses[i],
        next = result.poses[i + 1];
      const steps = next ? Math.max(1, Math.ceil((next.seconds - key.seconds) * 30)) : 1;
      for (let j = 0; j < steps; j++) {
        const seconds = key.seconds + (next ? ((next.seconds - key.seconds) * j) / steps : 0);
        const pose = j === 0 ? key.id : `${key.id} → ${next.id} (${seconds.toFixed(3)} s)`;
        draw(seconds);
        const posed = shapes();
        yield {
          outcome: result.id,
          seconds,
          pose,
          warnings: clippingWarnings(pose, posed, options.toleranceMetres),
          ...(padding ? { floor: floorWarnings(posed, padding) } : {}),
        };
      }
    }
  }
}

export interface ClipInterval {
  outcome: Result['id'];
  from: number;
  to: number;
  worst: Overlap;
}
/** One line per uninterrupted overlap, not a copy of the same warning 30 times per second. */
export function* intervals(samples: Iterable<SampleWarnings>): Generator<ClipInterval> {
  const active = new Map<string, ClipInterval>();
  for (const sample of samples) {
    const seen = new Set<string>();
    for (const w of sample.warnings) {
      const key = [sample.outcome, w.inside.who, w.inside.part, w.other.who, w.other.part].join(':');
      seen.add(key);
      const row = active.get(key);
      if (row) {
        row.to = sample.seconds;
        if (w.depthMetres > row.worst.depthMetres) row.worst = w;
      } else active.set(key, { outcome: sample.outcome, from: sample.seconds, to: sample.seconds, worst: w });
    }
    for (const [key, row] of active)
      if (!seen.has(key)) {
        yield row;
        active.delete(key);
      }
  }
  yield* active.values();
}
