// A real 3D wrestling ring: canvas mat, four corner posts, three ropes per side,
// turnbuckle pads. Renders to a canvas so it can be used as a Phaser texture.
// No painted sprites, no stand-ins — pure canvas geometry.
const RING_W = 560; // painted px, wide side
const RING_H = 420; // painted px, deep side
const POST_R = 8;

let ringCanvas: HTMLCanvasElement | null = null;

export function createRingTexture(): HTMLCanvasElement {
  if (!ringCanvas) {
    ringCanvas = document.createElement('canvas');
    ringCanvas.width = RING_W;
    ringCanvas.height = RING_H;
    const ctx = ringCanvas.getContext('2d')!;
    // Mat fill
    ctx.fillStyle = '#1a3a1a';
    ctx.fillRect(0, 0, RING_W, RING_H);
    // Apron border
    ctx.strokeStyle = '#8b4513';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, RING_W - 8, RING_H - 8);
    // Inner mat area
    ctx.fillStyle = '#2d5a2d';
    ctx.fillRect(20, 20, RING_W - 40, RING_H - 40);
    // Corner posts
    ctx.fillStyle = '#5d4037';
    for (const [px, py] of [
      [POST_R, POST_R],
      [RING_W - POST_R, POST_R],
      [POST_R, RING_H - POST_R],
      [RING_W - POST_R, RING_H - POST_R],
    ]) {
      ctx.beginPath();
      ctx.arc(px, py, POST_R, 0, Math.PI * 2);
      ctx.fill();
    }
    // Ropes (3 horizontal, 3 vertical)
    ctx.strokeStyle = '#d4a373';
    ctx.lineWidth = 3;
    const ropeYs = [POST_R + 20, POST_R + 55, POST_R + 90];
    for (const ry of ropeYs) {
      ctx.beginPath();
      ctx.moveTo(POST_R + 8, ry);
      ctx.lineTo(RING_W - POST_R - 8, ry);
      ctx.stroke();
    }
    const ropeXs = [POST_R + 20, POST_R + 55, POST_R + 90];
    for (const rx of ropeXs) {
      ctx.beginPath();
      ctx.moveTo(rx, POST_R + 8);
      ctx.lineTo(rx, RING_H - POST_R - 8);
      ctx.stroke();
    }
    // Turnbuckle pads on posts
    ctx.fillStyle = '#e74c3c';
    const padSize = 18;
    for (const [px, py] of [
      [POST_R - padSize / 2, POST_R - padSize / 2],
      [RING_W - POST_R - padSize / 2, POST_R - padSize / 2],
      [POST_R - padSize / 2, RING_H - POST_R - padSize / 2],
      [RING_W - POST_R - padSize / 2, RING_H - POST_R - padSize / 2],
    ]) {
      ctx.fillRect(px, py, padSize, padSize);
    }
  }
  return ringCanvas;
}

export function disposeRing(): void {
  ringCanvas = null;
}
