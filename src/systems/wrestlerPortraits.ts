// Still pictures of one wrestler on a DOM canvas: standing, or head and shoulders.
import { drawModelPose } from '../scenes/three/modelSheet';
import { drawModelPicture } from '../ui/wrestlerFaces';
import type { WrestlerAppearance } from '../types';

/** Draws one standing wrestler to fill a DOM canvas (draft portrait and look editor). */
export function renderWrestlerPreviewCanvas(canvas: HTMLCanvasElement, appearance: WrestlerAppearance, pose = 0): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const s = Math.min((canvas.height * 0.86) / 118, canvas.width / 150);
  drawModelPose(ctx, appearance.model, pose, canvas.width / 2, canvas.height - 8 * s, s);
}

/** Draws his head and shoulders to fill a DOM canvas, for when he is talking to the player. */
export function renderWrestlerFaceCanvas(
  canvas: HTMLCanvasElement,
  appearance: WrestlerAppearance
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawModelPicture(ctx, appearance.model, 2.6);
}
