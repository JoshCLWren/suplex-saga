import type { Man } from '../../src/data/moveFile/body';
import type { Move } from '../../src/data/moveFile/move';
import type { Vec } from '../../src/data/moveFile/vec';
import type { BodyHandle } from './editorPicking';
import type { Handle } from './editorEdit';

export function dragTargetWorld(doc: Move, man: Man, handle: Handle, spread: number, height: number, world: Vec): Vec {
  const target = handle === 'hips' ? man.hips : man[handle].target;
  const spot = 'from' in target ? target : undefined;
  return spot
    ? [
        (spot.from === 'corner' ? (doc.category === 'toprope' ? 1.5 : -1.5) : 0) + spot.forward * spread,
        spot.up * (spot.from === 'corner' ? 1 : height),
        spot.right * spread,
      ]
    : world;
}

export function dragMarker(who: 'attacker' | 'defender', handle: BodyHandle, x: number, y: number, anchor: boolean) {
  const marker = document.createElement('button');
  marker.className = 'marker ' + who;
  marker.style.left = x + 'px';
  marker.style.top = y + 'px';
  marker.title = who + ' ' + handle;
  marker.setAttribute('aria-label', marker.title);
  marker.classList.toggle('locked', anchor);
  return marker;
}
