# /// script
# dependencies = ["pillow"]
# ///
"""Marks failing frames on the rendered sprites: a ring where the fault is and the rule name.

uv run tools/blender/annotate.py <out_dir>   (reads validation.json and sprites/f*.png; writes validation/)
"""

import json
import os
import sys

from PIL import Image, ImageDraw

COLOR = {'error': (255, 60, 60, 255), 'warning': (255, 200, 40, 255)}
BG = (42, 42, 58, 255)


def main(out_dir: str) -> None:
    rep = json.load(open(os.path.join(out_dir, 'validation.json')))
    sprites = os.path.join(out_dir, 'sprites')
    first = sorted(os.listdir(sprites))[0]
    f0 = int(first[1:4])
    dest = os.path.join(out_dir, 'validation')
    os.makedirs(dest, exist_ok=True)
    marked: dict[int, Image.Image] = {}
    labels: dict[int, int] = {}
    for r in rep['results']:
        for f in r['frames']:
            path = os.path.join(sprites, f'f{f - f0:03d}.png')
            if not os.path.exists(path):
                continue
            if f not in marked:
                bg = Image.new('RGBA', Image.open(path).size, BG)
                bg.alpha_composite(Image.open(path).convert('RGBA'))
                marked[f] = bg
            d = ImageDraw.Draw(marked[f])
            for x, y in r['points'].get(str(f), []):
                if x or y:
                    d.ellipse((x - 9, y - 9, x + 9, y + 9), outline=COLOR[r['severity']], width=2)
            n = labels.get(f, 0)
            d.text((4, 4 + 11 * n), f"{r['severity']}: {r['rule']} {r['id']}", fill=COLOR[r['severity']])
            labels[f] = n + 1
    for f, im in marked.items():
        im.convert('RGB').resize((im.width * 2, im.height * 2), Image.NEAREST).save(os.path.join(dest, f'f{f:03d}.png'))
    if marked:
        frames = sorted(marked)
        ims = [marked[f] for f in frames][:12]
        w, h = ims[0].size
        cols = min(4, len(ims))
        sheet = Image.new('RGB', (w * cols, h * ((len(ims) + cols - 1) // cols)), BG[:3])
        for i, im in enumerate(ims):
            sheet.paste(im.convert('RGB'), ((i % cols) * w, (i // cols) * h))
        sheet.save(os.path.join(dest, 'contact_sheet.png'))
    s = rep['summary']
    print(f"ANNOTATED {len(marked)} frames; {'PASS' if s['pass'] else 'FAIL'} ({s['errors']} errors, {s['warnings']} warnings)")


if __name__ == '__main__':
    main(sys.argv[1])
