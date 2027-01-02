// The camera: the whole ring until something happens, then in on it.
import type Phaser from 'phaser';
import { middle } from './place';
import { clamp, type Playing } from './types';
import { fitPerch, type PerchBounds } from './perchCamera';

export interface StageFocus {
  x: number;
  y: number;
  spread?: number;
  minZoom?: number;
  height?: number;
  /** Explicit horizontal world bounds of a scene that must remain in frame, including at the ring edge. */
  fitX?: readonly [number, number];
  /** Explicit vertical world bounds of the authored pair, clear of both HUD edges. */
  fitY?: readonly [number, number];
  /** Optional impact-only global push, always constrained by both full-pair fits. */
  impactZoom?: number;
}

/** Fits a horizontal scene without panning outside the ring at normal zoom. */
export function fitHorizontal(width: number, zoom: number, centre: number, [left, right]: readonly [number, number]) {
  const safeWidth = width * 0.94;
  const middle = width / 2;
  const span = Math.max(1, right - left);
  const extent = Math.max(1, middle - left, right - middle);
  // If the scene reaches beyond the normal viewport, widen about its centre.
  const edgeZoom = safeWidth / (2 * extent);
  const z = Math.min(zoom, safeWidth / span, edgeZoom < 1 ? edgeZoom : Infinity);
  if (z < 1) return { z: Math.min(z, edgeZoom), x: middle };
  const half = width / (2 * z);
  const safeHalf = safeWidth / (2 * z);
  const min = Math.max(half, right - safeHalf);
  const max = Math.min(width - half, left + safeHalf);
  return { z, x: clamp(centre, min, Math.max(min, max)) };
}

/** Keep full silhouettes between both HUD edges, with one global camera zoom. */
export function fitVertical(
  { top, bottom }: { top: number; bottom: number },
  zoom: number,
  centre: number,
  [high, low]: readonly [number, number]
) {
  const safeHalf = (bottom - top) * 0.47;
  const z = Math.min(zoom, (safeHalf * 2) / Math.max(1, low - high));
  const min = low - safeHalf / z;
  const max = high + safeHalf / z;
  return { z, y: clamp(centre, min, Math.max(min, max)) };
}

export class StageCamera {
  /** The part of the screen between the health bars and the menu. */
  view: {
    top: number;
    bottom: number;
    width: number;
    fitNativePair?: boolean;
    fitNativeVertical?: boolean;
    backdrop?: { src: string; left: number; top: number; width: number; height: number };
  } = { top: 0, bottom: 1, width: 1 };
  private cam = { z: 1, x: 0, y: 0 };
  private camGoal: { x: number; y: number; z: number; fitX?: StageFocus['fitX']; fitY?: StageFocus['fitY'] } | null =
    null;

  constructor(
    private scene: Phaser.Scene,
    private manHeight: () => number
  ) {}

  get zoom(): number {
    return this.cam.z;
  }

  /** Whether it is pushed in on something, or on its way there. */
  get aiming(): boolean {
    return this.camGoal !== null;
  }

  /** Pushes in on a spot, or on nothing to show the whole ring again. */
  focus(at: StageFocus | null): void {
    if (!at) {
      this.camGoal = null;
      return;
    }
    const { top, bottom, width } = this.view;
    const close = clamp((0.56 * (bottom - top)) / this.manHeight(), 1.1, 2.3);
    const wide = (width * 0.94) / Math.max(1, (at.spread ?? 0) + this.manHeight() * 2);
    const tall = at.height ? ((bottom - top) * 0.92) / at.height : close;
    const base = clamp(Math.min(wide, tall), at.minZoom ?? 1, close);
    const z = at.fitX && at.fitY && at.impactZoom ? Math.min(2.3, base * (1 + at.impactZoom)) : base;
    const vertical = at.fitY ? fitVertical(this.view, z, at.y, at.fitY) : { z, y: at.y };
    const fit = at.fitX ? fitHorizontal(width, vertical.z, at.x, at.fitX) : { z: vertical.z, x: at.x };
    const y = at.fitY ? fitVertical(this.view, fit.z, at.y, at.fitY).y : at.y;
    this.camGoal = { ...fit, y, fitX: at.fitX, fitY: at.fitY };
  }

  follow(m: Playing): void {
    const a = middle(m.attacker);
    const d = middle(m.target);
    this.focus({ x: (a.x + d.x) / 2, y: (a.y + d.y) / 2, spread: Math.abs(a.x - d.x) });
  }

  update(dtMs: number, perch?: PerchBounds): void {
    const { top, bottom, width } = this.view;
    const sx = width / 2;
    const sy = (top + bottom) / 2;
    const perchZoom = perch ? fitPerch(this.view, perch) : undefined;
    const goal =
      perchZoom === undefined
        ? (this.camGoal ?? { x: sx, y: sy, z: 1 })
        : { x: sx, y: bottom - (bottom - sy) / perchZoom, z: perchZoom };
    const k = 1 - Math.exp(-dtMs / (this.camGoal ? 150 : 210));
    const c = this.cam;
    c.z += (goal.z - c.z) * k;
    c.x += (goal.x - c.x) * k;
    c.y += (goal.y - c.y) * k;
    if (!perch && !this.camGoal && Math.abs(c.z - 1) < 0.004) Object.assign(c, { z: 1, x: sx, y: sy });
    // Keep the cover in frame even while the normal camera transition is still catching up.
    const fitY = !perch ? this.camGoal?.fitY : undefined;
    if (fitY) c.z = fitVertical(this.view, c.z, c.y, fitY).z;
    const fit = !perch && this.camGoal?.fitX ? fitHorizontal(width, c.z, c.x, this.camGoal.fitX) : null;
    if (perchZoom !== undefined) {
      c.z = Math.min(c.z, perchZoom);
      c.x = sx;
      c.y = bottom - (bottom - sy) / c.z;
    }
    if (fit) c.z = fit.z;
    const x = fit?.x ?? (c.z < 1 ? sx : clamp(c.x, width / 2 / c.z, width - width / 2 / c.z));
    const preferredY = Math.min(c.y, bottom - (bottom - sy) / c.z);
    const y = fitY ? fitVertical(this.view, c.z, preferredY, fitY).y : preferredY;
    const main = this.scene.cameras.main;
    main.setZoom(c.z);
    main.setScroll(
      x - main.width / 2 - (sx - main.width / 2) / c.z,
      y - main.height / 2 - (sy - main.height / 2) / c.z
    );
  }
}
