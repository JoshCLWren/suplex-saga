"""Painted 2D move as a GIF, from tools/playtest/film.mjs's filmstrip.
    node tools/playtest/film.mjs snap_suplex && uv run --with pillow --with numpy tools/progress-page/film_gif.py snap_suplex OUT_DIR
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image

move, out = sys.argv[1], Path(sys.argv[2])
im = Image.open(Path(__file__).parents[1] / 'playtest' / 'shots' / f'film_{move}.png').convert('RGB')
w, h = im.size
rows = round(h / 330)
cw, ch = w // 4, h // rows
frames = []
for r in range(rows):
    for c in range(4):
        cell = im.crop((c * cw + 1, r * ch + 30, (c + 1) * cw - 1, (r + 1) * ch - 1))
        if np.asarray(cell).mean() < 200:  # skip the empty white cells at the end
            frames.append(cell)
durations = [70] * len(frames)
durations[-1] = 900
frames[0].save(out / f'{move}_2d.gif', save_all=True, append_images=frames[1:], duration=durations, loop=0, optimize=True)
print(out / f'{move}_2d.gif', len(frames), 'frames')
