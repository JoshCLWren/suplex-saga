import type Phaser from 'phaser';
import type { CombatUnit } from '../BattleScene';
import type { RingGeometry } from './types';

export interface PerchBounds {
  left: number;
  right: number;
  top: number;
}

interface FractionalBounds extends PerchBounds {
  bottom: number;
}

// Support cells are transparent padded renders of the actual model. Measure the
// visible silhouette, not the empty cell (which would unnecessarily shrink both men).
const frameBounds = new WeakMap<Phaser.Textures.Frame, FractionalBounds>();
const fullCell = { left: 0, right: 1, top: 0, bottom: 1 };

function silhouette(frame: Phaser.Textures.Frame): FractionalBounds {
  const known = frameBounds.get(frame);
  if (known) return known;
  const source = frame.texture.getSourceImage(frame.sourceIndex);
  if (!(source instanceof HTMLImageElement || source instanceof HTMLCanvasElement)) return fullCell;
  const { cutX, cutY, cutWidth: w, cutHeight: h } = frame;
  if (!w || !h) return fullCell;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return fullCell;
  try {
    ctx.drawImage(source, cutX, cutY, w, h, 0, 0, w, h);
    const pixels = ctx.getImageData(0, 0, w, h).data;
    let left = w,
      right = 0,
      top = h,
      bottom = 0;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (!pixels[(y * w + x) * 4 + 3]) continue;
        left = Math.min(left, x);
        right = Math.max(right, x + 1);
        top = Math.min(top, y);
        bottom = Math.max(bottom, y + 1);
      }
    }
    if (right <= left || bottom <= top) return fullCell; // a not-yet-filled cell can be retried
    const measured = {
      left: left / w,
      right: right / w,
      top: top / h,
      bottom: bottom / h,
    };
    frameBounds.set(frame, measured);
    return measured;
  } catch {
    return fullCell;
  }
}

export function alignSupportBottom(
  padY: number,
  displayHeight: number,
  originY: number,
  visibleBottom: number
): number {
  return padY + displayHeight * (originY - visibleBottom);
}

/** The visible soles meet the pad, not the bottom of the transparent cell. */
export function perchSupportY(sprite: Phaser.GameObjects.Sprite | undefined, padY: number): number {
  if (!sprite) return padY;
  return alignSupportBottom(padY, sprite.displayHeight, sprite.originY, silhouette(sprite.frame).bottom);
}

function visibleBounds(sprite: Phaser.GameObjects.Sprite): PerchBounds {
  const b = sprite.getBounds();
  const shape = sprite.rotation ? fullCell : silhouette(sprite.frame);
  const left = sprite.flipX ? 1 - shape.right : shape.left;
  const right = sprite.flipX ? 1 - shape.left : shape.right;
  return {
    left: b.x + b.width * left,
    right: b.x + b.width * right,
    top: b.y + b.height * shape.top,
  };
}

/** Include the destination before the climb, not just the moving man. World
 * positions, ring geometry and the move's authored starting point stay intact. */
export function perchBounds(
  units: readonly CombatUnit[],
  ring: RingGeometry,
  includeSettled = false
): PerchBounds | undefined {
  const men = units.filter((u) => !u.ko && u.activeSlot >= 0 && u.sprite?.visible);
  if (!men.some((u) => u.stance === 'top' || (includeSettled && u.spatialContinuity))) return undefined;
  let left = Infinity,
    right = -Infinity,
    top = Infinity;
  const include = (b: PerchBounds, dx = 0, dy = 0) => {
    left = Math.min(left, b.left + dx);
    right = Math.max(right, b.right + dx);
    top = Math.min(top, b.top + dy);
  };
  for (const u of men) {
    const s = u.sprite;
    if (!s) continue;
    const b = visibleBounds(s);
    include(b);
    if (u.stance === 'top') {
      const post = u.team === 'player' ? ring.postLeft : ring.postRight;
      include(b, post - s.x, perchSupportY(s, ring.postY) - s.y);
    }
  }
  return { left, right, top };
}

/** Only widen as required. Anchor the mat at the existing bottom of the stage,
 * and include the raised man's silhouette above the health bars' clear edge. */
export function fitPerch(view: { width: number; top: number; bottom: number }, bounds: PerchBounds): number {
  const side = Math.max(1, view.width / 2 - bounds.left, bounds.right - view.width / 2);
  const horizontal = (view.width * 0.94) / (side * 2);
  const vertical = ((view.bottom - view.top) * 0.97) / Math.max(1, view.bottom - bounds.top);
  return Math.min(1, horizontal, vertical);
}
