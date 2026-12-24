import type { Loop, Piece } from '../data/moves/format';

/** Paint left on the body round a joint, so a turned limb does not leave a gap there. */
const JOINT_PX = 8;

export interface CutPose {
  /** What is left of him. */
  rest: HTMLCanvasElement;
  /** What goes behind the other man. */
  tuck?: HTMLCanvasElement;
  /** One picture for each piece, in order. */
  pieces: HTMLCanvasElement[];
}

/** Splits one sprite frame into its moving pieces, its tucked part and what is left, all at the frame's size. */
export function cutPose(
  sheet: CanvasImageSource,
  sx: number,
  sy: number,
  width: number,
  height: number,
  tucked: readonly Loop[],
  pieces: readonly Piece[],
): CutPose {
  const layer = (draw: (ctx: CanvasRenderingContext2D) => void) => {
    const c = document.createElement('canvas');
    c.width = width;
    c.height = height;
    draw(c.getContext('2d')!);
    return c;
  };
  // each loop is filled on its own, so overlapping loops never cancel out
  const fill = (ctx: CanvasRenderingContext2D, loops: readonly Loop[]) => {
    for (const loop of loops) {
      ctx.beginPath();
      for (const [x, y] of loop) ctx.lineTo(x, y);
      ctx.fill();
    }
  };
  const clip = (source: CanvasImageSource, from: [number, number], how: GlobalCompositeOperation, mask: HTMLCanvasElement) =>
    layer((ctx) => {
      ctx.drawImage(source, from[0], from[1], width, height, 0, 0, width, height);
      ctx.globalCompositeOperation = how;
      ctx.drawImage(mask, 0, 0);
    });
  const lifted = pieces.map(({ loop, joint }) =>
    layer((ctx) => {
      fill(ctx, [loop]);
      ctx.globalCompositeOperation = 'destination-out';
      ctx.beginPath();
      ctx.arc(joint[0], joint[1], JOINT_PX, 0, Math.PI * 2);
      ctx.fill();
    })
  );
  const whole = layer((ctx) => ctx.drawImage(sheet, sx, sy, width, height, 0, 0, width, height));
  const gone = layer((ctx) => lifted.forEach((m) => ctx.drawImage(m, 0, 0)));
  const body = clip(whole, [0, 0], 'destination-out', gone);
  const cut: CutPose = {
    rest: body,
    pieces: pieces.map(({ loop }) => clip(whole, [0, 0], 'destination-in', layer((ctx) => fill(ctx, [loop])))),
  };
  if (tucked.length) {
    const mask = layer((ctx) => fill(ctx, tucked));
    cut.tuck = clip(body, [0, 0], 'destination-in', mask);
    cut.rest = clip(body, [0, 0], 'destination-out', mask);
  }
  return cut;
}
