import { runFrame, walkFrame } from '../../systems/paperDoll';
import type { Running } from './nativeRun';
import type { StageCamera } from './camera';
import { focusNativeApproach } from './nativeCamera';
import type { PairBoundsX } from '../three/pairBounds';
import { groundedTravelFloor } from './groundedTravel';
import { entryProgress, facingLeft } from './nativeEntry';
import { distanceWalkFrame } from './nativeWalkFrame';

const STEP_MS = 120;

/** The walk or run in, one picture at a time. True while they are still on their way. */
export function approachNative(m: Running, dt: number, camera: StageCamera): boolean {
  const total = m.legs.reduce((sum, l) => sum + l.ms, 0);
  if (m.ms >= total) return false;
  const before = m.ms;
  m.ms = Math.min(total, m.ms + dt);
  let gone = 0;
  for (const [i, l] of m.legs.entries()) {
    if (m.ms <= gone + l.ms) {
      const running = m.legs.length > 1;
      const x = l.from + (l.to - l.from) * ((m.ms - gone) / l.ms);
      const sprite = m.o.attacker.sprite!;
      sprite.setPosition(x, sprite.y);
      const stepping = !m.liveEntry || m.o.attacker.stance === 'up' || m.o.attacker.stance === 'back';
      if (stepping && (Math.abs(l.to - l.from) > 1 || (running && !m.liveEntry)))
        sprite
          .setFlipX(l.to < l.from)
          .setFrame(running ? runFrame(m.ms / (STEP_MS * 0.75)) : distanceWalkFrame(x - l.from, m.metre));
      if (running && i === 1 && before < gone) m.o.onRope?.(l.from);
      break;
    }
    gone += l.ms;
  }
  const k = entryProgress(m.ms, total);
  m.o.target.sprite!.x = m.target.from + (m.target.to - m.target.from) * k;
  if (m.entryFloor) {
    m.o.attacker.sprite!.y = m.entryFloor.attacker + (groundedTravelFloor(m, 'a') - m.entryFloor.attacker) * k;
    // The receiver still stands on the turnbuckle during a corner exit. Keep
    // his actual elevated sprite anchor while the attacker steps onto the
    // projected entry floor; the authored clip owns the eventual landing.
    const defenderFloor = m.exitDepth ? m.entryFloor.defender : m.floor;
    m.o.target.sprite!.y = m.entryFloor.defender + (defenderFloor - m.entryFloor.defender) * k;
    m.o.attacker.groundY = m.o.attacker.sprite!.y;
    if (!m.exitDepth) m.o.target.groundY = m.o.target.sprite!.y;
    if (
      (m.o.target.stance === 'up' || m.o.target.stance === 'back') &&
      Math.abs(m.target.to - m.target.from) + Math.abs(m.floor - m.entryFloor.defender) > 4
    ) {
      m.o.target.sprite!.setFrame(
        Math.abs(m.target.to - m.target.from) > 1
          ? distanceWalkFrame((m.target.to - m.target.from) * k, m.metre)
          : walkFrame(m.ms / STEP_MS)
      );
      if (m.liveEntry && m.target.to !== m.target.from) m.o.target.sprite!.setFlipX(m.target.to < m.target.from);
    }
  }
  if (m.liveEntry && k === 1 && m.scene.file) {
    const f = m.scene.file.facings(0);
    m.o.attacker.sprite!.setFlipX(facingLeft(f.a, m.dir));
    m.o.target.sprite!.setFlipX(facingLeft(f.b, m.dir));
  }
  const a = m.o.attacker.sprite!.x,
    b = m.o.target.sprite!.x;
  const fitX: PairBoundsX | undefined =
    m.entryFloor && camera.view.fitNativePair
      ? [Math.min(a, b) - m.metre * 0.6, Math.max(a, b) + m.metre * 0.6]
      : undefined;
  focusNativeApproach(camera, m, fitX);
  return true;
}
