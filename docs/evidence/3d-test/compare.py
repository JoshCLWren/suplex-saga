# Side-by-side animated comparison: painting | their body | their body restyled | our body with their punch
import glob
from PIL import Image, ImageDraw, ImageFont
H = 420; BG = (42, 42, 58)
def on_bg(im):
    b = Image.new('RGBA', im.size, BG + (255,)); b.alpha_composite(im.convert('RGBA')); return b.convert('RGB')
def fit(im, nearest):
    w = int(im.width * H / im.height); return im.resize((w, H), Image.NEAREST if nearest else Image.LANCZOS)
paint = fit(on_bg(Image.open('to3d/doll0.png').crop((70, 90, 330, 375))), True)
cols = [('Today: painting', None, True), ('1. Their body', 'to3d/ual_jab/plain', False), ('2. Their body, our style', 'to3d/ual_jab/toon', True), ('3. Our body, their punch', 'to3d/fr_uj', True)]
seqs = []
for title, d, near in cols:
    if d is None: seqs.append([paint]); continue
    seqs.append([fit(on_bg(Image.open(f)), near) for f in sorted(glob.glob(d + '/*.png'))])
n = max(len(s) for s in seqs)
try: font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 20)
except Exception: font = ImageFont.load_default()
frames = []
for i in range(n):
    ims = [s[min(i, len(s) - 1)] for s in seqs]
    W = sum(im.width for im in ims) + 20 * (len(ims) + 1)
    o = Image.new('RGB', (W, H + 50), BG); d = ImageDraw.Draw(o); x = 20
    for (title, _, _), im in zip(cols, ims):
        o.paste(im, (x, 40)); d.text((x, 8), title, fill=(255, 220, 120), font=font); x += im.width + 20
    frames.append(o)
hold = [400] + [90] * (n - 2) + [600]
frames[0].save('cmp/compare.gif', save_all=True, append_images=frames[1:], duration=hold, loop=0)
frames[n // 2].save('cmp/compare_still.png'); print(frames[0].size, n)
