import { damageImpact, impactOf } from '../../systems/impact';
import type { Running } from './nativeRun';
import { nextFileClipTime } from './frameClock';
import type { MoveSound } from './impactCue';

function nativeImpact(m: Running) {
  const slam = ['grapple', 'behind', 'ground'].includes(m.o.move.group);
  const kind: 'hit' | 'slam' = (m.scene.file ? m.scene.file.sound === 'slam' : slam) ? 'slam' : 'hit';
  const effect =
    m.scene.file && m.o.impactDamage !== undefined
      ? damageImpact(kind, m.o.impactDamage, m.o.reduceImpactMotion)
      : { ...impactOf(kind, m.o.power ?? m.o.move.rules.power), emphasis: 0 };
  return { kind, effect, slam };
}

/** The author's cue and exact drawing time stay authoritative, even during presentation speed changes. */
export function nextNativeClip(m: Running, end: number, dt: number): number {
  if (!m.scene.file) return Math.min(end, m.clip + dt);
  const emphasis = m.o.outcome === 'land' && m.scene.file.impact !== undefined ? nativeImpact(m).effect.emphasis : 0;
  return nextFileClipTime(m.clip, end, dt, m.scene.keys ?? [], m.impact, m.landed, emphasis);
}

export function nativeHit(m: Running, cue: MoveSound | undefined): void {
  const { kind, effect, slam } = nativeImpact(m);
  m.freeze = effect.freezeMs;
  // The next raw model delta can include rendering time from *before* the new cue was visible.
  // Anchor the authored pause after the exact pose is drawn; legacy clips retain their game-clock pause.
  m.freezeUntil =
    m.scene.file && m.o.impactDamage !== undefined && m.freeze > 0 ? performance.now() + m.freeze : undefined;
  const x = m.origin + m.dir * m.hips.b * m.metre;
  m.o.onImpact(kind, true, x, m.floor - (slam ? 0 : 1.2 * m.metre), cue);
}

export function updateNativeFreeze(m: Running, dt: number): void {
  // Context events may arrive late and restoration may block. Only visible frames count.
  if (m.freezeUntil === null) m.freezeUntil = performance.now() + m.freeze;
  else if (m.freezeUntil === undefined) m.freeze -= dt;
  else {
    m.freeze = Math.max(0, m.freezeUntil - performance.now());
    if (!m.freeze) m.freezeUntil = undefined;
  }
}
