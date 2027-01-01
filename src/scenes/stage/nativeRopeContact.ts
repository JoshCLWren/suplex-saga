import type { Capsule } from '../../data/moveFile/clipping';
import type { CombatUnit } from '../battle/types';
import { MATCH_STAGE_TURN } from '../three/matchAngle';
import type { PairScene } from '../three/pairRenderer';
import { clamp, type RingGeometry, type PlayOptions } from './types';

export interface RopePlacement {
  origin: number;
  floor: number;
  metre: number;
  dir: 1 | -1;
}

/** The measured body's capsules, without staging-envelope padding. Each
 * capsule is checked against the actual rope planes at its own depth. */
export function crossesRopePlane(capsules: readonly Capsule[], at: RopePlacement, ring: RingGeometry): boolean {
  const depth = ring.nativeDepth;
  const span = ring.interiorAt?.(at.floor);
  if (!depth || !ring.interiorAt || !span || !(span[1] > span[0]) || !(at.metre > 0)) return false;
  const scale = (at.metre * 2 * depth.halfX) / (span[1] - span[0]);
  const z0 = depth.at(at.floor);
  const cos = Math.cos(MATCH_STAGE_TURN),
    sin = Math.sin(MATCH_STAGE_TURN);
  for (const cap of capsules) {
    if (cap.who !== 'defender') continue;
    // Sample the capsule's actual projected cross-section, not a bounding
    // rectangle that combines unrelated x and z radii at a perspective corner.
    const steps = Math.max(1, Math.ceil(Math.hypot(cap.end[0] - cap.start[0], cap.end[2] - cap.start[2]) / 0.05));
    for (let i = 0; i <= steps; i++) {
      const xLocal = cap.start[0] + ((cap.end[0] - cap.start[0]) * i) / steps;
      const zLocal = cap.start[2] + ((cap.end[2] - cap.start[2]) * i) / steps;
      const z = z0 + (-sin * xLocal + cos * zLocal) * scale;
      if (z - cap.radius * scale <= -depth.halfZ || z + cap.radius * scale >= depth.halfZ) return true;
      const x = at.origin + at.dir * (cos * xLocal + sin * zLocal) * at.metre;
      // The 32 circumference samples never extend beyond the measured capsule.
      for (let j = 0; j < 32; j++) {
        const angle = (j * Math.PI) / 16;
        const sampleDepth = z + Math.sin(angle) * cap.radius * scale;
        const sampleX = x + Math.cos(angle) * cap.radius * at.metre;
        const sides = ring.interiorAt(depth.floor(clamp(sampleDepth, -depth.halfZ, depth.halfZ)));
        if (sampleX <= sides[0] || sampleX >= sides[1]) return true;
      }
    }
  }
  return false;
}

type Contact = { target: CombatUnit; move: string; contact: boolean };
const last = new WeakMap<CombatUnit, Contact>();

/** Native held key, including its actual unconscious combat context, checked
 * before playback. The marker is overwritten by every native animation. */
export function rememberNativeRopeContact(
  o: PlayOptions,
  scene: PairScene,
  at: RopePlacement,
  ring: RingGeometry
): void {
  const key = scene.file?.held;
  const capsules = key !== undefined && o.outcome === 'land' ? scene.capsulesAt?.(key) : undefined;
  last.set(o.attacker, {
    target: o.target,
    move: o.move.id,
    contact: Boolean(capsules && crossesRopePlane(capsules, at, ring)),
  });
}

export function nativeRopeContact(attacker: CombatUnit, target: CombatUnit, move?: string): boolean {
  const sample = last.get(attacker);
  return Boolean(sample?.target === target && (move === undefined || sample.move === move) && sample.contact);
}
