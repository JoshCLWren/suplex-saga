# /// script
# dependencies = ["pillow", "numpy", "scipy", "opencv-python-headless"]
# ///
"""Draws every picture of every painted move about as the game stacks it (average builds, stand-in heads).

uv run scripts/draw-pairs.py [out_dir]  ->  out_dir/all_N.png, ten moves a sheet, eight pictures a row.
"""
import importlib.util, io, json, sys
from pathlib import Path

from PIL import Image, ImageDraw
spec = importlib.util.spec_from_file_location('bp', Path(__file__).with_name('build-pairs.py')); bp = importlib.util.module_from_spec(spec); spec.loader.exec_module(bp)
S = Path(sys.argv[1] if len(sys.argv) > 1 else 'art-review/pairs')
S.mkdir(parents=True, exist_ok=True)
ref = bp.heads(bp.cells(bp.load('pair_suplex_heads'))[0])
def crop(h):
    im = Image.fromarray(h); return im.crop(im.getbbox())
HA, HB = crop(ref[0]), crop(ref[1]).transpose(Image.FLIP_LEFT_RIGHT)
rows = []
for f in sorted(Path('src/data/moves/pairs').glob('*.json')):
    d = json.loads(f.read_text()); mid = f.stem; art = 'suplex' if mid == 'snap_suplex' else mid
    blob = Path(f'assets/sprites/pairs/{art}_average.bin').read_bytes()
    n = int.from_bytes(blob[:4], 'little'); at = 4 + n; files = {}
    for name, size in json.loads(blob[4:4 + n]):
        files[name] = blob[at:at + size]; at += size
    L = {r: Image.open(io.BytesIO(files[f'{art}_{r}_average.webp'])).convert('RGBA') for r in ('a', 'b', 'front')}
    row = Image.new('RGB', (8 * 260, 340), 'white')
    for k, fr in enumerate(d['pairs']['average_average']):
        c = Image.new('RGBA', (520, 680), (255, 255, 255, 255))
        box = ((k % 4) * 384, (k // 4) * 512, (k % 4) * 384 + 384, (k // 4) * 512 + 512)
        def layer(r, dx=0, dy=0):
            c.alpha_composite(L[r].crop(box), (68 + dx, 84 + dy))
        def head(img, pos, t):
            deg, left = t[0], len(t) > 1
            h = img.resize((img.width // 2, img.height // 2), Image.LANCZOS)
            if left: h = h.transpose(Image.FLIP_LEFT_RIGHT)
            h = h.rotate(-deg, expand=True, resample=Image.BICUBIC)
            c.alpha_composite(h, (max(0, 68 + pos[0] // 2 - h.width // 2), max(0, 84 + pos[1] // 2 - h.height // 2)))
        layer('a'); layer('b', fr['b'][0] // 2, fr['b'][1] // 2)
        over = k in d['headOver']
        if not over: head(HB, fr['headB'], d['headsB'][k])
        layer('front')
        if over: head(HB, fr['headB'], d['headsB'][k])
        head(HA, fr['headA'], d['headsA'][k])
        row.paste(c.resize((260, 340)).convert('RGB'), (k * 260, 0))
    ImageDraw.Draw(row).text((4, 4), mid, fill='black')
    rows.append(row)
per = 10
for p in range(0, len(rows), per):
    sheet = Image.new('RGB', (2080, 340 * per), 'white')
    for i, r in enumerate(rows[p:p + per]): sheet.paste(r, (0, i * 340))
    sheet.resize((1248, 2040)).save(S / f'all_{p // per}.png')
print(len(rows))
