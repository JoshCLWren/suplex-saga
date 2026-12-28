# /// script
# requires-python = ">=3.11"
# dependencies = ["pillow"]
# ///
"""Compose the body-proportion evidence sheets from the renders in docs/evidence/builds/raw.

Run from the repo root: uv run scripts/proportions-sheet.py docs/evidence/builds/raw docs/evidence/builds /mnt/extra/josh/code/suplex-saga-art

The raw renders come from tools/blender/builds.py. This script lays out the per-build check
sheets, the body-slam sheet, and the painted 3D-vs-2D comparison sheet. The 2D wrestler is
assembled with the same anchors and HEAD_SCALE as src/systems/paperDoll.ts.
"""

import json
import shutil
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
DOLL = ROOT / 'assets' / 'sprites' / 'doll'
BUILDS = ('lean', 'average', 'heavyweight', 'giant')
VIEWS = (('front', 'Front'), ('side', 'Side'), ('threeq', 'Three-quarter'))
BG = (11, 11, 16, 255)
GOLD = (240, 208, 96, 255)
WHITE = (245, 245, 245, 255)
GREY = (190, 190, 200, 255)
BORDER = (52, 52, 64, 255)

# src/systems/paperDoll.ts: standing cell 32, average neck anchor, head scale and head anchor.
STAND_CELL = 32
NECK_AVERAGE = (405, 214)
HEAD_SCALE = 0.31
HEAD_NECK = (420, 525)
FLOOR_Y = 720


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


def cell(img, columns, index, size=384):
    col, row = index % columns, index // columns
    return img.crop((col * size, row * size, (col + 1) * size, (row + 1) * size))


def body_cell(build):
    sheet = Image.open(DOLL / f'body_{build}.webp').convert('RGBA')
    return cell(sheet, 8, STAND_CELL).resize((768, 768), Image.Resampling.LANCZOS)


def face_cell():
    sheet = Image.open(DOLL / 'faces.webp').convert('RGBA')
    return cell(sheet, 8, 0).resize((768, 768), Image.Resampling.LANCZOS)


def neck_width(body, anchor):
    row = body.crop((0, anchor[1], body.width, anchor[1] + 1))
    alpha = row.getchannel('A')
    x = anchor[0]
    if alpha.getpixel((x, 0)) <= 128:
        return 0
    left = x
    while left > 0 and alpha.getpixel((left - 1, 0)) > 128:
        left -= 1
    right = x
    while right < alpha.width - 1 and alpha.getpixel((right + 1, 0)) > 128:
        right += 1
    return right - left + 1


def compose_2d_average():
    body = body_cell('average')
    face = face_cell()
    canvas = Image.new('RGBA', (768, 768), (0, 0, 0, 0))
    canvas.alpha_composite(body)
    h = HEAD_SCALE
    head = face.resize((round(768 * h), round(768 * h)), Image.Resampling.LANCZOS)
    left = round(NECK_AVERAGE[0] - HEAD_NECK[0] * h)
    top = round(NECK_AVERAGE[1] - HEAD_NECK[1] * h)
    canvas.alpha_composite(head, (left, top))
    return crop_alpha(canvas)


def alpha_mask(img):
    return img.getchannel('A').point(lambda v: 255 if v > 128 else 0)


def row_runs(mask, y, min_len=6):
    row = mask.crop((0, y, mask.width, y + 1))
    runs = []
    start = None
    for x in range(mask.width):
        on = row.getpixel((x, 0)) > 0
        if on and start is None:
            start = x
        if not on and start is not None:
            if x - start >= min_len:
                runs.append((start, x - 1))
            start = None
    if start is not None and mask.width - start >= min_len:
        runs.append((start, mask.width - 1))
    return runs


def two_d_ratios():
    body = body_cell('average')
    face = face_cell()
    mask = alpha_mask(body)
    bbox = mask.getbbox()
    top, body_h = bbox[1], bbox[3] - bbox[1]
    face_box = crop_alpha(face)
    head_w = face_box.width * HEAD_SCALE
    head_h = face_box.height * HEAD_SCALE
    neck = neck_width(body, NECK_AVERAGE)
    shoulder_runs = row_runs(mask, round(top + 0.12 * body_h))
    outer_shoulder = (shoulder_runs[-1][1] - shoulder_runs[0][0] + 1) if shoulder_runs else 0
    arm_runs = row_runs(mask, round(top + 0.35 * body_h))
    if len(arm_runs) >= 3:
        torso = (arm_runs[1][0] + arm_runs[1][1]) / 2
        left = (arm_runs[0][0] + arm_runs[0][1]) / 2
        right = (arm_runs[-1][0] + arm_runs[-1][1]) / 2
        arm_centre = (abs(left - torso) + abs(right - torso)) / 2
    else:
        arm_centre = 0.206 * body_h
    return {
        'head_w': head_w / body_h,
        'head_h': head_h / body_h,
        'neck': neck / body_h,
        'outer_shoulder': outer_shoulder / body_h,
        'arm_centre': arm_centre / body_h,
    }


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


def proportions_sheet(raw, out, art):
    painted = crop_alpha(Image.open(raw / 'painted_wrestler.png').convert('RGBA'))
    flat = compose_2d_average()
    figure_h = 700
    painted = fit_height(painted, figure_h)
    flat = fit_height(flat, figure_h)
    width, height = 1600, 1000
    sheet = Image.new('RGBA', (width, height), BG)
    draw = ImageDraw.Draw(sheet)
    draw.text((width // 2, 34), 'Suplex Saga — painted wrestler proportions', font=font(36, True), fill=GOLD, anchor='ma')
    draw.text((width // 2, 82), 'Three-quarter comparison: 3D painted wrestler shaped with the same proportions as the 2D painted wrestler', font=font(20), fill=GREY, anchor='ma')
    floor_y = 860
    top_y = floor_y - figure_h
    for x, img, title, sub in (
        (450, painted, '3D painted wrestler', 'three-quarter view matching the 2D sprite'),
        (1150, flat, '2D painted wrestler', 'standing cell, average build'),
    ):
        sheet.alpha_composite(img, (x - img.width // 2, top_y))
        draw.text((x, 112), title, font=font(24, True), fill=WHITE, anchor='ma')
        draw.text((x, 144), sub, font=font(18), fill=GREY, anchor='ma')
    draw.line((100, floor_y, width - 100, floor_y), fill=BORDER, width=1)
    draw.line((100, top_y, width - 100, top_y), fill=BORDER, width=1)
    draw.line((800, 180, 800, floor_y), fill=BORDER, width=1)

    measurements = json.loads((raw / 'measurements.json').read_text())
    m = measurements.get('painted', measurements['average'])
    r = two_d_ratios()
    line1 = (
        f"2D painted average: head {r['head_w']:.3f} W × {r['head_h']:.3f} H of body · "
        f"neck {r['neck']:.3f} · outer shoulders {r['outer_shoulder']:.3f} · arm centres {r['arm_centre']:.3f}"
    )
    line2 = (
        f"3D painted average: head {m['head_w_ratio']:.3f} W × {m['head_h_ratio']:.3f} H of body · "
        f"neck {m['neck_ratio']:.3f} · outer shoulders {m['outer_shoulder_ratio']:.3f} · arm centres {m['arm_centre_ratio']:.3f}"
    )
    draw.text((width // 2, 900), line1, font=font(18), fill=GREY, anchor='ma')
    draw.text((width // 2, 930), line2, font=font(18), fill=GREY, anchor='ma')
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
    proportions_sheet(raw, out / 'proportions.png', art)


if __name__ == '__main__':
    main()
