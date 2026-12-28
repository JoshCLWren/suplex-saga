# /// script
# requires-python = ">=3.11"
# dependencies = ["pillow"]
# ///
"""Compose the body-proportion evidence sheets from the renders in docs/evidence/builds/raw.

Run from the repo root: uv run scripts/proportions-sheet.py docs/evidence/builds/raw docs/evidence/builds /mnt/extra/josh/code/suplex-saga-art

The raw renders come from tools/blender/builds.py. This script lays out the per-build check
sheets, the body-slam sheet, and the original-vs-changed painted comparison sheet.
"""

import shutil
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

BUILDS = ('lean', 'average', 'heavyweight', 'giant')
VIEWS = (('front', 'Front'), ('side', 'Side'), ('threeq', 'Three-quarter'))
BG = (11, 11, 16, 255)
GOLD = (240, 208, 96, 255)
WHITE = (245, 245, 245, 255)
GREY = (190, 190, 200, 255)
BORDER = (52, 52, 64, 255)


def font(size, bold=False):
    name = 'DejaVuSans-Bold.ttf' if bold else 'DejaVuSans.ttf'
    for folder in ('/usr/share/fonts/truetype/dejavu', '/usr/share/fonts/truetype/liberation'):
        path = Path(folder) / name
        if path.exists():
            return ImageFont.truetype(str(path), size)
    return ImageFont.load_default()


def crop_alpha(img):
    alpha = img.getchannel('A').point(lambda v: 255 if v > 128 else 0)
    bbox = alpha.getbbox()
    return img.crop(bbox) if bbox else img


def fit_height(img, height):
    width = max(1, round(img.width * height / img.height))
    return img.resize((width, height), Image.Resampling.LANCZOS)


def contact_sheet(raw, out, prefix, title):
    cell_w, cell_h = 360, 420
    left_w, header_h, margin, gap = 130, 80, 20, 8
    width = margin + left_w + 3 * cell_w + 2 * gap + margin
    height = margin + header_h + 4 * cell_h + 3 * gap + margin
    sheet = Image.new('RGBA', (width, height), BG)
    draw = ImageDraw.Draw(sheet)
    draw.text((margin, 10), title, font=font(28, True), fill=GOLD)
    for col, (_key, label) in enumerate(VIEWS):
        x = margin + left_w + col * (cell_w + gap) + cell_w // 2
        draw.text((x, margin + 52), label, font=font(20, True), fill=WHITE, anchor='ma')
    for row, build in enumerate(BUILDS):
        y = margin + header_h + row * (cell_h + gap)
        draw.text((margin + left_w // 2, y + cell_h // 2), build.capitalize(), font=font(18, True), fill=GOLD, anchor='mm')
        for col, (view, _label) in enumerate(VIEWS):
            path = raw / f'{prefix}_{build}_{view}.png'
            if not path.exists():
                raise SystemExit(f'missing render: {path}')
            img = Image.open(path).convert('RGBA').resize((cell_w, cell_h), Image.Resampling.LANCZOS)
            x = margin + left_w + col * (cell_w + gap)
            sheet.alpha_composite(img, (x, y))
            draw.rectangle((x, y, x + cell_w - 1, y + cell_h - 1), outline=BORDER)
    sheet.convert('RGB').save(out)
    print('WROTE', out)


def body_slam_sheet(raw, out):
    cell_w, cell_h = 600, 700
    margin, gap, header_h = 20, 20, 60
    width = margin * 2 + cell_w * 2 + gap
    height = margin * 2 + header_h + cell_h * 2 + gap
    sheet = Image.new('RGBA', (width, height), BG)
    draw = ImageDraw.Draw(sheet)
    draw.text((margin, 16), 'Body slam carry pose — each build as attacker, average opponent', font=font(26, True), fill=GOLD)
    for i, build in enumerate(BUILDS):
        col, row = i % 2, i // 2
        x = margin + col * (cell_w + gap)
        y = margin + header_h + row * (cell_h + gap)
        path = raw / f'slam_{build}_front.png'
        if not path.exists():
            raise SystemExit(f'missing render: {path}')
        img = Image.open(path).convert('RGBA').resize((cell_w, cell_h), Image.Resampling.LANCZOS)
        sheet.alpha_composite(img, (x, y))
        draw.rectangle((x, y, x + cell_w - 1, y + cell_h - 1), outline=BORDER)
        draw.rectangle((x + 8, y + 8, x + 8 + 150, y + 40), fill=(0, 0, 0, 170))
        draw.text((x + 16, y + 14), build.capitalize(), font=font(20, True), fill=GOLD)
    sheet.convert('RGB').save(out)
    print('WROTE', out)


def original_changed_sheet(raw, out, art):
    figure_h = 500
    width, height = 1600, 1250
    sheet = Image.new('RGBA', (width, height), BG)
    draw = ImageDraw.Draw(sheet)
    draw.text((width // 2, 30), 'Suplex Saga — original vs changed painted wrestler', font=font(36, True), fill=GOLD, anchor='ma')
    draw.text(
        (width // 2, 78),
        'Only the neck, head and shoulders/upper arms change; legs, knees, hands, forearms and waist are untouched',
        font=font(20),
        fill=GREY,
        anchor='ma',
    )
    columns = (
        ('orig', 'Original', 450),
        ('changed', 'Changed', 1150),
    )
    rows = (
        ('front', 'Front', 150),
        ('threeq', 'Three-quarter', 700),
    )
    for key, label, x in columns:
        draw.text((x, 112), label, font=font(26, True), fill=WHITE, anchor='ma')
    for view, label, y in rows:
        draw.text((20, y + figure_h // 2), label, font=font(22, True), fill=GOLD, anchor='lm')
        for key, _label, x in columns:
            path = raw / f'{key}_{view}.png'
            if not path.exists():
                raise SystemExit(f'missing render: {path}')
            img = fit_height(crop_alpha(Image.open(path).convert('RGBA')), figure_h)
            sheet.alpha_composite(img, (x - img.width // 2, y))
            draw.rectangle((x - 330, y, x + 330, y + figure_h), outline=BORDER)
    draw.line((100, 150 + figure_h + 25, width - 100, 150 + figure_h + 25), fill=BORDER, width=1)
    sheet.convert('RGB').save(out)
    print('WROTE', out)
    if art:
        art_path = Path(art) / 'proportions.png'
        art_path.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(out, art_path)
        print('WROTE', art_path)


def main():
    if len(sys.argv) < 3:
        raise SystemExit('usage: proportions-sheet.py RAW_DIR OUT_DIR [ART_DIR]')
    raw, out = Path(sys.argv[1]), Path(sys.argv[2])
    art = Path(sys.argv[3]) if len(sys.argv) > 3 else None
    out.mkdir(parents=True, exist_ok=True)
    contact_sheet(raw, out / 'check_idle.png', 'idle', 'Idle stance — every build, front / side / three-quarter')
    contact_sheet(raw, out / 'check_jab.png', 'jab', 'Jab — every build, front / side / three-quarter')
    contact_sheet(raw, out / 'check_slam.png', 'slam', 'Body slam — every build, front / side / three-quarter')
    body_slam_sheet(raw, out / 'body_slam.png')
    original_changed_sheet(raw, out / 'proportions.png', art)


if __name__ == '__main__':
    main()
