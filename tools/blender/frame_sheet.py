# /// script
# dependencies = ["pillow"]
# ///
"""A labelled sheet of chosen frames from a render, cropped to the wrestlers, for reviews (Astra, the owner).

uv run tools/blender/frame_sheet.py OUT_DIR SHEET.png [--frames 0,8,16 | --count 18] [--cols 6]
Frame labels give the 30 fps frame and the 60 fps sheet frame (2f + 1) when --sheet-fps is 60.
"""

import argparse
import os

from PIL import Image, ImageDraw


def main():
    p = argparse.ArgumentParser()
    p.add_argument('out_dir')
    p.add_argument('sheet')
    p.add_argument('--frames')
    p.add_argument('--count', type=int, default=18)
    p.add_argument('--cols', type=int, default=6)
    p.add_argument('--sheet-fps', type=int, default=60)
    o = p.parse_args()
    spr = os.path.join(o.out_dir, 'sprites')
    n = len([f for f in os.listdir(spr) if f.endswith('.png')])
    fs = [int(x) for x in o.frames.split(',')] if o.frames else \
        sorted({round(i * (n - 1) / (o.count - 1)) for i in range(o.count)})
    ims = [Image.open(os.path.join(spr, f'f{i:03d}.png')).convert('RGBA') for i in fs]
    box = None
    for im in ims:
        b = im.getbbox() or (0, 0, 1, 1)
        box = b if box is None else (min(box[0], b[0]), min(box[1], b[1]), max(box[2], b[2]), max(box[3], b[3]))
    cw, ch = box[2] - box[0], box[3] - box[1]
    rows = (len(ims) + o.cols - 1) // o.cols
    sheet = Image.new('RGB', (o.cols * cw, rows * (ch + 14)), (42, 42, 58))
    d = ImageDraw.Draw(sheet)
    for k, (f, im) in enumerate(zip(fs, ims)):
        x, y = (k % o.cols) * cw, (k // o.cols) * (ch + 14)
        bg = Image.new('RGBA', (cw, ch), (42, 42, 58, 255))
        bg.alpha_composite(im.crop(box))
        sheet.paste(bg.convert('RGB'), (x, y + 14))
        label = f'frame {f}' + (f' (sheet {2 * f + 1})' if o.sheet_fps == 60 else '')
        d.text((x + 4, y + 1), label, fill=(255, 255, 0))
    sheet.save(o.sheet)
    print('SHEET', o.sheet, len(fs), 'frames')


main()
