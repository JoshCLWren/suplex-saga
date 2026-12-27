# /// script
# dependencies = ["pillow", "numpy"]
# ///
"""Turns raw Blender frames into Suplex sprites: 1-px dark outline, nearest-neighbour scale, GIF and strip.

uv run tools/blender/sprites.py <out_dir>   (reads <out_dir>/raw/f*.png)
"""

import glob
import json
import os
import sys

import numpy as np
from PIL import Image

STYLE = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'style.json')))
BG = (42, 42, 58)


def outline(im: Image.Image) -> Image.Image:
    a = np.asarray(im.convert('RGBA')).copy()
    solid = a[..., 3] > 127
    a[..., 3] = np.where(solid, 255, 0)
    grow = np.zeros_like(solid)
    for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        grow |= np.roll(np.roll(solid, dy, 0), dx, 1)
    edge = grow & ~solid
    a[edge] = list(STYLE['outline']) + [255]
    return Image.fromarray(a)


def main(out_dir: str) -> None:
    files = sorted(glob.glob(os.path.join(out_dir, 'raw', 'f*.png')))
    if not files:
        raise SystemExit(f'no frames in {out_dir}/raw')
    k = STYLE['scale']
    sprites = [outline(Image.open(f)) for f in files]
    os.makedirs(os.path.join(out_dir, 'sprites'), exist_ok=True)
    big = []
    for i, s in enumerate(sprites):
        s.save(os.path.join(out_dir, 'sprites', f'f{i:03d}.png'))
        bg = Image.new('RGBA', s.size, BG + (255,))
        bg.alpha_composite(s)
        big.append(bg.convert('RGB').resize((s.width * k, s.height * k), Image.NEAREST))
    hold = [400] + [33] * (len(big) - 2) + [400] if len(big) > 2 else [500] * len(big)
    big[0].save(os.path.join(out_dir, 'move.gif'), save_all=True, append_images=big[1:], duration=hold, loop=0)
    pick = big[:: max(1, len(big) // 6)][:6]
    strip = Image.new('RGB', (sum(b.width for b in pick), pick[0].height), BG)
    x = 0
    for b in pick:
        strip.paste(b, (x, 0))
        x += b.width
    strip.save(os.path.join(out_dir, 'strip.png'))
    print('WROTE', os.path.join(out_dir, 'move.gif'), 'and strip.png,', len(sprites), 'frames')


if __name__ == '__main__':
    main(sys.argv[1])
