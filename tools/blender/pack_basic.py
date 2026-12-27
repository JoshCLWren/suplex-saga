# /// script
# dependencies = ["pillow", "numpy"]
# ///
"""Pack a solo #271 clip using the existing sprite outline and preview palette.

uv run tools/blender/pack_basic.py /tmp/fall docs/evidence/blender/basics/fall_backward.gif
Keeps the original 263x172 solo viewport, 3x nearest-neighbour scale and
30 fps cadence. Non-looping actions hold the final frame for 600 ms.
"""
import argparse
import json
from pathlib import Path

from PIL import Image, ImageChops
from sprites import BG, outline

parser = argparse.ArgumentParser()
parser.add_argument('render_dir', type=Path)
parser.add_argument('gif', type=Path)
args = parser.parse_args()
frames = sorted((args.render_dir / 'raw').glob('f*.png'))
pose = json.loads((args.render_dir / 'ground.json').read_text())['pose']
mapping = json.loads(Path(__file__).with_name('basics.json').read_text())['poses'][pose]
if len(frames) != mapping['endFrame'] - mapping['startFrame'] + 1:
    raise ValueError('rendered frame count differs from basic mapping')

big = []
view = (100, 93, 363, 265)
for frame in frames:
    with Image.open(frame) as raw:
        sprite = outline(raw)
    # The original solo preview viewport extends five pixels below the raw frame.
    canvas = Image.new('RGBA', (380, 265), BG + (255,))
    canvas.alpha_composite(sprite)
    canvas = canvas.convert('RGB')
    extents = ImageChops.difference(canvas, Image.new('RGB', canvas.size, BG)).getbbox()
    if extents is None or not (view[0] <= extents[0] and view[1] <= extents[1]
                               and extents[2] <= view[2] and extents[3] <= view[3]):
        raise ValueError(f'{frame.name}: character clipped or missing in solo viewport: {extents}')
    big.append(canvas.crop(view).resize((789, 516), Image.Resampling.NEAREST))

# GIF ticks are 10 ms. Distribute 30/40 ms frames so the total is true 30 fps.
ticks = [round(i * 100 / 30) for i in range(len(big) + 1)]
durations = [(b - a) * 10 for a, b in zip(ticks, ticks[1:])]
if not mapping.get('loop'):
    durations[-1] += 600
args.gif.parent.mkdir(parents=True, exist_ok=True)
big[0].save(args.gif, save_all=True, append_images=big[1:], duration=durations,
            loop=0, disposal=2)
print(f'{mapping["action"]}: {len(big)} frames packed')
