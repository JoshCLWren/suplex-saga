// Still pictures of one wrestler on a DOM canvas: standing, or head and shoulders.
import { DOLL_STANDING_PX, POSE, drawDoll } from './paperDoll';
import { drawModelPose } from '../scenes/three/modelSheet';
import { drawModelPicture } from '../ui/wrestlerFaces';
import type { WrestlerAppearance } from '../types';

/** Draws one standing wrestler to fill a DOM canvas (draft portrait and look editor). */
export function renderWrestlerPreviewCanvas(canvas: HTMLCanvasElement, appearance: WrestlerAppearance, pose = 0): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (appearance.model && !appearance.outfit) {
    const s = Math.min((canvas.height * 0.86) / DOLL_STANDING_PX, canvas.width / 150);
    return drawModelPose(ctx, appearance.model, pose, canvas.width / 2, canvas.height - 8 * s, s);
  }
  const scale = Math.min(canvas.height / 690, canvas.width / 470);
  const y = canvas.height - 16 * scale;
  drawDoll(ctx, appearance, [{ pose, x: canvas.width / 2 + 5 * scale, y }], scale);
}

/** Draws his head and shoulders to fill a DOM canvas, for when he is talking to the player. */
export function renderWrestlerFaceCanvas(
  canvas: HTMLCanvasElement,
  appearance: WrestlerAppearance,
  hurt = false
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (appearance.model && !appearance.outfit) return drawModelPicture(ctx, appearance.model, 2.6);
  const pose = hurt ? POSE.HURT : POSE.IDLE;
  const scale = (canvas.height / 690) * 2.05;
  drawDoll(ctx, appearance, [{ pose, x: canvas.width / 2 - 12 * scale, y: 668 * scale }], scale);
}
