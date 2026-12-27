# /// script
# dependencies = ["pillow", "numpy"]
# ///
"""The pair JSON for a 3D-made move, and a picture of where everything lands in the game's cells (#273).

    uv run tools/blender/pair_preview.py KEYPOSES_DIR OUT_DIR [--end -0.8]

Reads keyposes.py's output (keys.json, A_kNNN.png, B_kNNN.png). Writes OUT_DIR/pair.json (average pairing only)
and OUT_DIR/preview.png: each key's 3D renders placed in a 768 x 1024 cell as the game will place the paintings,
the mat line, each head's centre and crown direction (yellow A, cyan B) and A's planted point.
"""

import argparse
import json
import math
import os
import sys

import numpy as np
from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import pair_geometry as pg  # noqa: E402


def box(path: str) -> list[float]:
    a = np.array(Image.open(path).convert('RGBA'))[..., 3] > 127
    ys, xs = np.nonzero(a)
    return [float(xs.min()), float(ys.min()), float(xs.max() + 1), float(ys.max() + 1)]


def main() -> None:
    p = argparse.ArgumentParser()
    p.add_argument('src')
    p.add_argument('out')
    p.add_argument('--end', type=float, default=-0.8)
    o = p.parse_args()
    keys = json.load(open(os.path.join(o.src, 'keys.json')))
    names = [(f"A_k{k['frame']:03d}.png", f"B_k{k['frame']:03d}.png") for k in keys['keys']]
    boxes = [{'A': box(os.path.join(o.src, a)), 'B': box(os.path.join(o.src, b))} for a, b in names]
    data = pg.pair_data(keys, boxes, o.end)
    ts = pg.transforms(keys, boxes)
    os.makedirs(o.out, exist_ok=True)
    with open(os.path.join(o.out, 'pair.json'), 'w') as fh:
        json.dump(data, fh, separators=(',', ':'))
    w, h = keys['size']
    sheet = Image.new('RGBA', (pg.CELL_W * 4, pg.CELL_H * 2), (40, 40, 50, 255))
    for i, (key, (a, b)) in enumerate(zip(keys['keys'], names)):
        t = ts[i]
        size = (round(w * t['s']), round(h * t['s']))
        c = Image.new('RGBA', (pg.CELL_W, pg.CELL_H), (40, 40, 50, 255))
        for n in (b, a):
            im = Image.open(os.path.join(o.src, n)).convert('RGBA').resize(size, Image.NEAREST)
            c.alpha_composite(im, (round(t['tx']), round(t['ty'])))
        g = ImageDraw.Draw(c)
        g.line([0, pg.FLOOR, pg.CELL_W, pg.FLOOR], fill=(120, 120, 140), width=2)
        f = data['pairs']['average_average'][i]
        for who, col in (('A', 'yellow'), ('B', 'cyan')):
            x, y = f['head' + who]
            tilt = data['heads' + who][i][0]
            r = math.radians(tilt)
            g.ellipse([x - 8, y - 8, x + 8, y + 8], outline=col, width=3)
            g.line([x, y, x + math.sin(r) * 60, y - math.cos(r) * 60], fill=col, width=4)
        px = data['planted'][i]
        g.polygon([(px, pg.FLOOR), (px - 10, pg.FLOOR + 18), (px + 10, pg.FLOOR + 18)], fill='orange')
        g.text((10, 10), f"k{key['frame']}  {data['at'][i]} ms  small {data['small'][i]}", fill='white')
        g.rectangle([0, 0, pg.CELL_W - 1, pg.CELL_H - 1], outline=(90, 90, 110))
        sheet.paste(c, ((i % 4) * pg.CELL_W, (i // 4) * pg.CELL_H))
    sheet.resize((sheet.width // 2, sheet.height // 2), Image.LANCZOS).save(os.path.join(o.out, 'preview.png'))
    print('PAIR small', data['small'], '->', o.out)


if __name__ == '__main__':
    main()
