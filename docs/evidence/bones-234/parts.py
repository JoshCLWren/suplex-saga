"""Cut the December 24 puppet sheets into RGBA parts with bounding boxes; contact sheet for viewing."""
import sys
import numpy as np
from PIL import Image, ImageDraw

D = '/mnt/extra/josh/code/suplex-saga/assets/sprites/parts/'
OUT = '/tmp/claude-1000/s/121563066779/scratchpad/parts/'
import os
os.makedirs(OUT, exist_ok=True)
sheets = ['torso', 'hips', 'arms', 'hands', 'legs', 'feet', 'toward', 'bent']
tiles = []
for n in sheets:
    im = np.array(Image.open(D + f'puppet_{n}_average.png').convert('RGB')).astype(int)
    r, g, b = im[..., 0], im[..., 1], im[..., 2]
    bg = (r > 180) & (b > 180) & (g < 110)
    for k in range(8):
        y0, x0 = (k // 4) * 768, (k % 4) * 768
        cell = im[y0:y0 + 768, x0:x0 + 768]
        m = ~bg[y0:y0 + 768, x0:x0 + 768]
        ys, xs = np.nonzero(m)
        a, b2, c, d = xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
        rgba = np.dstack([cell, m * 255]).astype(np.uint8)[b2:d, a:c]
        Image.fromarray(rgba, 'RGBA').save(OUT + f'{n}{k}.png')
        tiles.append((f'{n}{k}', Image.fromarray(rgba, 'RGBA')))
cols = 8
S = 200
sheet = Image.new('RGB', (cols * S, (len(tiles) // cols) * (S + 14)), (40, 40, 40))
dr = ImageDraw.Draw(sheet)
for i, (name, t) in enumerate(tiles):
    x, y = (i % cols) * S, (i // cols) * (S + 14)
    sc = min(1.0, (S - 8) / max(t.size))
    tt = t.resize((max(1, int(t.width * sc)), max(1, int(t.height * sc))))
    sheet.paste(tt, (x + 4, y + 14), tt)
    dr.text((x + 4, y + 1), f'{name} {t.width}x{t.height}', fill=(255, 255, 0))
sheet.save('/tmp/claude-1000/s/121563066779/scratchpad/cmp/parts_contact.png')
