import type { Loop } from '../data/moves/format';

/** Splits one sprite frame into what is inside the loops and what is left, both at the frame's size. */
export function cutFrame(
  sheet: CanvasImageSource,
  sx: number,
  sy: number,
  width: number,
  height: number,
  loops: readonly Loop[],
): { part: HTMLCanvasElement; rest: HTMLCanvasElement } {
  const layer = (draw: (ctx: CanvasRenderingContext2D) => void) => {
    const c = document.createElement('canvas');
    c.width = width;
    c.height = height;
    draw(c.getContext('2d')!);
    return c;
  };
  // each loop is filled on its own, so overlapping loops never cancel out
  const mask = layer((ctx) => {
    for (const loop of loops) {
      ctx.beginPath();
      for (const [x, y] of loop) ctx.lineTo(x, y);
      ctx.fill();
    }
  });
  const keep = (how: GlobalCompositeOperation) =>
    layer((ctx) => {
      ctx.drawImage(sheet, sx, sy, width, height, 0, 0, width, height);
      ctx.globalCompositeOperation = how;
      ctx.drawImage(mask, 0, 0);
    });
  return { part: keep('destination-in'), rest: keep('destination-out') };
}
