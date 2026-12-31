import { runFrame, walkFrame, WALK_STEPS } from '../../systems/paperDoll';
import type { PairBoundsX } from '../three/pairBounds';
import type { StageCamera } from './camera';
import type { Leg, Running } from './nativeRun';

/** The two actual alternating support steps move ~0.23m per cached phase (150ms at brisk walking pace). */
const PHASE_METRES = 0.23;
const PHASE_MS = 150;
const NEAR_STILL_METRES = 0.07;
const LEGACY_STEP_MS = 120;

/** Distance in the projected stage's shared model metres; includes a fitted change of floor line. */
export const gaitDistance = (leg: Leg, fromY: number, toY: number, metre: number): number =>
  Math.hypot(leg.to - leg.from, toY - fromY) / metre;

export const gaitDuration = (metres: number): number =>
  metres < NEAR_STILL_METRES ? 1 : (metres / PHASE_METRES) * PHASE_MS;

/** Each actor advances according to their own travel, not the other actor's shared clock. */
export function gaitFrame(metres: number, progress: number, backward: boolean): number | undefined {
  if (metres < NEAR_STILL_METRES) return undefined;
  const step = Math.floor((metres * progress) / PHASE_METRES);
  return walkFrame(backward ? (WALK_STEPS - (step % WALK_STEPS)) % WALK_STEPS : step);
}

/** Only ordinary fitted authored movement uses the physical gait; corner/legacy paths stay unchanged. */
export function advanceNativeApproach(m: Running, dt: number, camera: StageCamera): boolean {
  const total = m.legs.reduce((sum, l) => sum + l.ms, 0);
  if (m.ms >= total) return false;
  const before = m.ms;
  m.ms = Math.min(total, m.ms + dt);
  const k = m.ms / total;
  const attacker = m.o.attacker.sprite!;
  const target = m.o.target.sprite!;
  const leg = m.legs[0];
  if (m.entryFloor && leg) {
    const advance = (sprite: typeof attacker, path: Leg, entryY: number, standing: boolean) => {
      const movingLeft = path.to < path.from;
      const backwards = path.to !== path.from && movingLeft !== sprite.flipX;
      const frame = gaitFrame(gaitDistance(path, entryY, m.floor, m.metre), k, backwards);
      sprite.setPosition(path.from + (path.to - path.from) * k, entryY + (m.floor - entryY) * k);
      if (standing && frame !== undefined) sprite.setFrame(frame);
    };
    advance(attacker, leg, m.entryFloor.attacker, m.o.attacker.stance === 'up');
    advance(target, m.target, m.entryFloor.defender, m.o.target.stance === 'up');
    m.o.attacker.groundY = attacker.y;
    m.o.target.groundY = target.y;
  } else {
    let gone = 0;
    for (const [i, l] of m.legs.entries()) {
      if (m.ms <= gone + l.ms) {
        const running = m.legs.length > 1;
        const x = l.from + (l.to - l.from) * ((m.ms - gone) / l.ms);
        attacker
          .setPosition(x, attacker.y)
          .setFlipX(l.to < l.from)
          .setFrame(running ? runFrame(m.ms / (LEGACY_STEP_MS * 0.75)) : walkFrame(m.ms / LEGACY_STEP_MS));
        if (running && i === 1 && before < gone) m.o.onRope?.(l.from);
        break;
      }
      gone += l.ms;
    }
    target.x = m.target.from + (m.target.to - m.target.from) * k;
  }
  const a = attacker.x;
  const b = target.x;
  const fitX: PairBoundsX | undefined =
    m.entryFloor && camera.view.fitNativePair
      ? [Math.min(a, b) - m.metre * 0.6, Math.max(a, b) + m.metre * 0.6]
      : undefined;
  camera.focus({ x: m.origin, y: m.floor - m.metre, spread: m.metre * 0.8, fitX });
  return true;
}
