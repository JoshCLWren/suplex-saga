# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy", "pillow", "scipy"]
# ///
"""Cut the puppet sheets (assets/sprites/parts/puppet_*.png) into one atlas of loose body parts.

Run from the repo root: uv run scripts/build-puppet.py
Writes assets/sprites/puppet/average.webp and average.json (where each part lies in it).
"""
import json
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage as nd

SRC, OUT, N = Path('assets/sprites/parts'), Path('assets/sprites/puppet'), 768
VIEWS5 = ('front', 'front34', 'side', 'back34', 'back')
FOUR = ('front', 'outer', 'back', 'inner')
# sheet name -> the eight parts in cell order, as "part/view"
SHEETS = {
    'torso': [f'chest/{v}' for v in VIEWS5] + ['belly/front', 'belly/side', 'belly/back'],
    'hips': [f'hips/{v}' for v in VIEWS5] + ['belly/front34', 'belly/back34', 'neck/side'],
    'arms': [f'upperarm/{v}' for v in FOUR] + [f'forearm/{v}' for v in FOUR],
    'hands': [f'hand/{v}' for v in ('fist', 'knuckles', 'palm', 'back', 'grip', 'chop', 'claw', 'relaxed')],
    'legs': [f'thigh/{v}' for v in FOUR] + [f'shin/{v}' for v in FOUR],
    'feet': [f'foot/{v}' for v in ('side', 'front', 'back', 'front34', 'pointed', 'flexed', 'sole', 'top')],
    'toward': ['upperarm/toward', 'forearm/toward', 'thigh/toward', 'shin/toward',
               'upperarm/away', 'forearm/away', 'thigh/away', 'shin/away'],
    'bent': ['upperarm/flexed', 'elbow/bent', 'knee/bent', 'chest/twist', 'chest/arched', 'chest/hunched',
             'hips/seated', 'hips/apart'],
}


def cut(sheet: np.ndarray, i: int) -> Image.Image:
    c = sheet[i // 4 * N:(i // 4 + 1) * N, i % 4 * N:(i % 4 + 1) * N]
    r, g, b = c[..., 0], c[..., 1], c[..., 2]
    flat = (r > 170) & (b > 170) & (g < 110)
    solid = nd.binary_opening(~(flat | (nd.binary_dilation(flat, iterations=3) & (np.minimum(r, b) - g > 45) & (b > r * 0.55))))
    lab, n = nd.label(solid)
    solid = lab == 1 + int(np.argmax(nd.sum(solid, lab, range(1, n + 1))))  # stray specks are not the part
    ys, xs = np.nonzero(solid)
    rgba = np.dstack([c, solid * 255]).astype('uint8')
    return Image.fromarray(rgba[ys.min():ys.max() + 1, xs.min():xs.max() + 1])


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    parts = []
    for sheet_name, names in SHEETS.items():
        sheet = np.array(Image.open(SRC / f'puppet_{sheet_name}_average.png').convert('RGB')).astype(int)
        parts += [(name, cut(sheet, i)) for i, name in enumerate(names)]
    # shelf packing
    width, x, y, shelf, places = 1536, 0, 0, 0, {}
    for name, im in parts:
        if x + im.width > width:
            x, y, shelf = 0, y + shelf + 2, 0
        places[name] = [x, y, im.width, im.height]
        x, shelf = x + im.width + 2, max(shelf, im.height)
    atlas = Image.new('RGBA', (width, y + shelf))
    for name, im in parts:
        atlas.paste(im, tuple(places[name][:2]))
    atlas.save(OUT / 'average.webp', quality=92, method=6)
    (OUT / 'average.json').write_text(json.dumps(places, separators=(',', ':')) + '\n')
    print(len(places), 'parts', atlas.size)


if __name__ == '__main__':
    main()
