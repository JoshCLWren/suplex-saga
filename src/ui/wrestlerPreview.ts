import {
  PREVIEW_FRAME_HEIGHT,
  PREVIEW_FRAME_MS,
  PREVIEW_FRAME_WIDTH,
  renderPreviewIdle,
} from '../scenes/three/previewIdle';

const SELECT_DEBOUNCE_MS = 160;
// The atlas is rendered only once; inexpensive 2D interpolation keeps breathing smooth.
const DRAW_MS = 1000 / 30;

interface Preview {
  id: string;
  fallback: string;
  delay?: ReturnType<typeof setTimeout>;
  timer?: ReturnType<typeof setInterval>;
  canvas?: HTMLCanvasElement;
}

const previews = new WeakMap<HTMLElement, Preview>();

/** Restore the existing portrait and stop any pending load or paint when a selection leaves. */
export function disposeWrestlerPreview(box: HTMLElement): void {
  const preview = previews.get(box);
  if (!preview) return;
  previews.delete(box);
  clearTimeout(preview.delay);
  clearInterval(preview.timer);
  preview.canvas?.remove();
  if (preview.canvas && box.style.backgroundImage === 'none') box.style.backgroundImage = preview.fallback;
}

/**
 * The caller paints its static portrait as a fallback first. Only this selected-model box
 * gets a short 3D-generated idle; tiles remain static and no WebGL renderer stays live.
 */
export function showWrestlerPreview(box: HTMLElement, modelId: string): void {
  const current = previews.get(box);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  if (current?.id === modelId && !reduced.matches) {
    if (current.canvas && box.style.backgroundImage !== 'none') {
      current.fallback = box.style.backgroundImage;
      box.style.backgroundImage = 'none';
    }
    return;
  }
  disposeWrestlerPreview(box);
  if (reduced.matches) return;
  const preview: Preview = { id: modelId, fallback: box.style.backgroundImage };
  previews.set(box, preview);
  const valid = () => previews.get(box) === preview && box.isConnected && !reduced.matches;

  preview.delay = setTimeout(() => {
    if (!valid()) {
      if (previews.get(box) === preview) disposeWrestlerPreview(box);
      return;
    }
    void renderPreviewIdle(modelId, valid)
      .then((frames) => {
        if (!valid() || !frames.length) {
          if (previews.get(box) === preview) disposeWrestlerPreview(box);
          return;
        }
        const canvas = document.createElement('canvas');
        canvas.width = PREVIEW_FRAME_WIDTH;
        canvas.height = PREVIEW_FRAME_HEIGHT;
        canvas.style.cssText = 'display:block;width:100%;height:100%;pointer-events:none';
        canvas.setAttribute('aria-hidden', 'true');
        canvas.dataset.wrestlerPreview = modelId;
        const context = canvas.getContext('2d');
        if (!context) {
          disposeWrestlerPreview(box);
          return;
        }
        preview.canvas = canvas;
        preview.fallback = box.style.backgroundImage;
        box.style.backgroundImage = 'none';
        box.append(canvas);
        let phase = 0;
        const draw = () => {
          const index = Math.floor(phase);
          const blend = phase - index;
          context.clearRect(0, 0, canvas.width, canvas.height);
          context.globalAlpha = 1 - blend;
          context.drawImage(frames[index], 0, 0);
          if (blend > 0) {
            // Premultiplied colours/alpha are interpolated without a dark or ghosted edge.
            context.globalCompositeOperation = 'lighter';
            context.globalAlpha = blend;
            context.drawImage(frames[(index + 1) % frames.length], 0, 0);
            context.globalCompositeOperation = 'source-over';
          }
          context.globalAlpha = 1;
        };
        draw();
        preview.timer = setInterval(() => {
          if (!valid()) {
            if (previews.get(box) === preview) disposeWrestlerPreview(box);
            return;
          }
          if (document.hidden || !box.getClientRects().length || document.querySelector('dialog.face-picker[open]'))
            return;
          phase = (phase + DRAW_MS / PREVIEW_FRAME_MS) % frames.length;
          draw();
        }, DRAW_MS);
      })
      .catch(() => {
        // A bad/slow model or unavailable WebGL must never remove the static portrait.
        if (previews.get(box) === preview) disposeWrestlerPreview(box);
      });
  }, SELECT_DEBOUNCE_MS);
}
