# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy", "pillow", "scipy"]
# ///
"""Recolour the painted 3D wrestler body into the game's modular colour variants.

Run from the repo root:
    uv run scripts/recolour-body.py
    uv run scripts/recolour-body.py --skin '#f6d5b8' --primary '#2563eb' --secondary '#ffd447' --boot '#1e3a8a' --out /tmp/blue.png

The painting (body_wrestler.png) is painted with red gear on a magenta background. The pattern
(body_pattern.png) gives the body silhouette. Only the red gear and skin are recoloured:
  trunks -> primaryColor (GEAR_PRIMARY_COLORS)
  knee pads and boots -> bootColor (BOOT_COLORS)
  wristbands -> secondaryColor (GEAR_SECONDARY_COLORS)
  skin -> skinTone (SKIN_TONES)
Background, outlines, laces and face details stay as painted. The palettes are read from
src/systems/characterRenderer.ts, the same choices the game uses for a wrestler.
"""
from __future__ import annotations

import argparse
import re
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage as nd

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
ART = Path('/mnt/extra/josh/code/suplex-saga-art')
PAINT = ART / 'body_wrestler.png'
PATTERN = ART / 'body_pattern.png'
PALETTE_SRC = ROOT / 'src/systems/characterRenderer.ts'
OUT = ROOT / 'docs/evidence/gear-colours/contact-sheet.png'

PALETTE_NAMES = ('SKIN_TONES', 'GEAR_PRIMARY_COLORS', 'GEAR_SECONDARY_COLORS', 'BOOT_COLORS')
CELL = 1536
HEAD_Y = 300


def read_palettes(path: Path) -> dict[str, list[str]]:
    text = path.read_text()
    palettes = {}
    for name in PALETTE_NAMES:
        match = re.search(rf'export const {name}\s*=\s*\[(.*?)\];', text, re.S)
        if not match:
            raise SystemExit(f'no {name} in {path}')
        palettes[name] = re.findall(r"'(#[0-9a-fA-F]{6})'", match.group(1))
    return palettes


def hex_rgb(value: str) -> np.ndarray:
    value = value.lstrip('#')
    return np.array([int(value[i : i + 2], 16) for i in (0, 2, 4)], dtype=np.float64)


def shade(d: np.ndarray, mask: np.ndarray, color: np.ndarray, div: float) -> None:
    """Paint `color` at the brightness of the original red channel, like paperDoll.ts."""
    ys, xs = np.nonzero(mask)
    light = d[ys, xs, 0] / div
    over = np.maximum(0, light - 1) * 0.6
    lit = np.minimum(1, light)
    base = np.maximum(color, 34)
    for c in range(3):
        d[ys, xs, c] = base[c] * lit + (255 - base[c]) * over


def multiply(d: np.ndarray, mask: np.ndarray, color: np.ndarray, ref: np.ndarray) -> None:
    ys, xs = np.nonzero(mask)
    for c in range(3):
        d[ys, xs, c] = d[ys, xs, c] * color[c] / ref[c]


def build_masks(
    paint: np.ndarray, pattern: np.ndarray
) -> tuple[dict[str, np.ndarray], np.ndarray, np.ndarray, np.ndarray]:
    """Return gear masks, the red-gear pixel mask, the skin mask and the measured skin reference."""
    h, w = paint.shape[:2]
    if pattern.shape[:2] != (h, w) or h % 2 or w % 2:
        raise SystemExit('painting and pattern must be the same even-sized 2x2 sheet')
    cell = h // 2
    s = cell / CELL
    r, g, b = paint[..., 0], paint[..., 1], paint[..., 2]
    bg_p = (r > 170) & (b > 170) & (g < 110)
    bg_g = (pattern[..., 0] > 170) & (pattern[..., 2] > 170) & (pattern[..., 1] < 110)
    fg_p, fg_g = ~bg_p, ~bg_g
    body = nd.binary_dilation(fg_g, iterations=2) & fg_p
    red = (r > 112) & (g < r * 0.40) & (b < r * 0.42) & body

    masks = {kind: np.zeros_like(red) for kind in ('trunks', 'knee', 'boots', 'wrist')}
    for cy in range(2):
        for cx in range(2):
            y0, x0 = cy * cell, cx * cell
            cell_red = red[y0 : y0 + cell, x0 : x0 + cell]
            closed = nd.binary_closing(cell_red, iterations=3)
            labels, count = nd.label(closed)
            yy, _xx = np.mgrid[0:cell, 0:cell]
            for k in range(1, count + 1):
                comp = labels == k
                area = int(comp.sum())
                if area < 300 * s * s:
                    continue
                ys, xs = np.nonzero(comp)
                xmin, xmax, ymin, ymax = int(xs.min()), int(xs.max()), int(ys.min()), int(ys.max())
                cxm, cym = float(xs.mean()), float(ys.mean())
                kind = None
                if cx == 0:
                    if ymin < 400 * s and (xmax < 350 * s or xmin > 1200 * s) and area > 500 * s * s:
                        kind = 'wrist'
                elif ymin < 350 * s and area > 500 * s * s:
                    kind = 'wrist'
                if kind is None:
                    if 600 * s < cym < 800 * s and area > 5000 * s * s:
                        kind = 'trunks'
                    elif 980 * s < cym < 1150 * s and area > 3000 * s * s:
                        kind = 'knee'
                    elif cym > 1150 * s and area > 3000 * s * s:
                        kind = 'boots'
                if kind is None:
                    continue
                mask = comp.copy()
                for y in range(cell):
                    if mask[y].sum() < 15 * s:
                        mask[y] = False
                if kind == 'trunks':
                    mask &= yy < 800 * s
                elif kind == 'knee':
                    mask &= (yy > 990 * s) & (yy < 1160 * s)
                elif kind == 'boots':
                    mask &= yy > 1150 * s
                masks[kind][y0 : y0 + cell, x0 : x0 + cell] |= mask

    gear = np.zeros_like(red)
    for mask in masks.values():
        gear |= mask
    gear_pix = gear & (r > 20) & (g < r * 0.62) & (b < r * 0.62)

    mx, mn = paint.max(2), paint.min(2)
    sat = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1), 0)
    val = mx / 255.0
    skin_col = (
        (r > 90)
        & (g > r * 0.35)
        & (g < r * 0.90)
        & (b > r * 0.20)
        & (b < r * 0.80)
        & (sat > 0.12)
        & (val > 0.35)
    )
    head = np.zeros_like(red)
    for cy in range(2):
        for cx in range(2):
            head[cy * cell : cy * cell + int(HEAD_Y * s), cx * cell : (cx + 1) * cell] = True
    skin = body & ~gear & (skin_col | (red & ~head))
    return masks, gear_pix, skin


def recolour(
    paint: np.ndarray,
    masks: dict[str, np.ndarray],
    gear_pix: np.ndarray,
    skin: np.ndarray,
    skin_ref: np.ndarray,
    skin_tone: str,
    primary: str,
    secondary: str,
    boot: str,
) -> np.ndarray:
    d = paint.astype(np.float64).copy()
    multiply(d, skin, hex_rgb(skin_tone), skin_ref)
    shade(d, gear_pix & masks['trunks'], hex_rgb(primary), 212)
    shade(d, gear_pix & masks['knee'], hex_rgb(boot), 205)
    shade(d, gear_pix & masks['boots'], hex_rgb(boot), 205)
    shade(d, gear_pix & masks['wrist'], hex_rgb(secondary), 205)
    return np.clip(d, 0, 255).astype(np.uint8)


def font(size: int) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    for name in ('DejaVuSans.ttf', 'DejaVuSans-Bold.ttf'):
        try:
            return ImageFont.truetype(name, size)
        except OSError:
            pass
    return ImageFont.load_default(size=size)


def cutout(rgb: np.ndarray, fg: np.ndarray, size: int) -> Image.Image:
    """Resize the 2x2 sheet and replace its magenta background with transparency."""
    rgba = np.dstack([rgb, np.where(fg, 255, 0).astype(np.uint8)])
    return Image.fromarray(rgba, 'RGBA').resize((size, size), Image.Resampling.LANCZOS)


def contact_sheet(
    paint: np.ndarray,
    pattern: np.ndarray,
    palettes: dict[str, list[str]],
    masks: dict[str, np.ndarray],
    gear_pix: np.ndarray,
    skin: np.ndarray,
    skin_ref: np.ndarray,
    out: Path,
) -> None:
    r, g, b = paint[..., 0], paint[..., 1], paint[..., 2]
    fg = ~((r > 170) & (b > 170) & (g < 110))
    skins = palettes['SKIN_TONES']
    primaries = palettes['GEAR_PRIMARY_COLORS']
    secondaries = palettes['GEAR_SECONDARY_COLORS']
    boots = palettes['BOOT_COLORS']
    variants = [
        (
            skins[i % len(skins)],
            primaries[(i * 3) % len(primaries)],
            secondaries[(i * 5) % len(secondaries)],
            boots[(i * 3) % len(boots)],
        )
        for i in range(16)
    ]

    cols, card, gap, pad = 4, 384, 18, 28
    label_h = 44
    header_h = 92
    palette_h = 190
    width = pad * 2 + cols * card + (cols - 1) * gap
    rows = (len(variants) + cols - 1) // cols
    height = header_h + rows * (card + label_h + gap) + palette_h + pad
    sheet = Image.new('RGB', (width, height), (20, 18, 26))
    draw = ImageDraw.Draw(sheet)
    title_font, body_font, small_font = font(30), font(15), font(12)
    draw.text((pad, 24), 'Suplex Saga 3D body recolours', fill=(255, 214, 102), font=title_font)
    draw.text(
        (pad, 62),
        'body_wrestler.png + body_pattern.png  ·  palettes from src/systems/characterRenderer.ts',
        fill=(190, 186, 200),
        font=body_font,
    )

    for i, (skin_tone, primary, secondary, boot) in enumerate(variants):
        row, col = divmod(i, cols)
        x = pad + col * (card + gap)
        y = header_h + row * (card + label_h + gap)
        draw.rounded_rectangle((x - 6, y - 6, x + card + 6, y + card + 6), radius=12, fill=(32, 29, 40))
        rgb = recolour(paint, masks, gear_pix, skin, skin_ref, skin_tone, primary, secondary, boot)
        sheet.paste(cutout(rgb, fg, card), (x, y), cutout(rgb, fg, card))
        draw.text((x + 4, y + card + 8), f'skin {skin_tone}  ·  gear {primary}', fill=(238, 234, 244), font=small_font)
        draw.text((x + 4, y + card + 24), f'trim {secondary}  ·  boot {boot}', fill=(170, 166, 182), font=small_font)

    py = header_h + rows * (card + label_h + gap) + 8
    draw.line((pad, py - 12, width - pad, py - 12), fill=(60, 55, 72), width=1)
    rows_palette = (
        ('Skin tones', skins),
        ('Gear primary', primaries),
        ('Gear secondary', secondaries),
        ('Boot colours', boots),
    )
    for row, (label, colours) in enumerate(rows_palette):
        y = py + row * 42
        draw.text((pad, y + 8), label, fill=(190, 186, 200), font=small_font)
        x0 = pad + 118
        step = min(92, (width - pad - x0) // len(colours))
        for j, colour in enumerate(colours):
            x = x0 + j * step
            draw.rounded_rectangle((x, y, x + step - 8, y + 24), radius=4, fill=tuple(int(v) for v in hex_rgb(colour)))
            draw.text((x, y + 26), colour, fill=(150, 146, 162), font=small_font)

    out.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(out)
    print('wrote', out)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--paint', type=Path, default=PAINT)
    parser.add_argument('--pattern', type=Path, default=PATTERN)
    parser.add_argument('--palette', type=Path, default=PALETTE_SRC)
    parser.add_argument('--out', type=Path)
    parser.add_argument('--skin')
    parser.add_argument('--primary')
    parser.add_argument('--secondary')
    parser.add_argument('--boot')
    args = parser.parse_args()

    palettes = read_palettes(args.palette)
    paint = np.array(Image.open(args.paint).convert('RGB')).astype(np.float64)
    pattern = np.array(Image.open(args.pattern).convert('RGB')).astype(np.float64)
    masks, gear_pix, skin = build_masks(paint, pattern)
    r, g, b = paint[..., 0], paint[..., 1], paint[..., 2]
    mx, mn = paint.max(2), paint.min(2)
    sat = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1), 0)
    skin_ref = np.median(
        paint[
            (r > 90)
            & (g > r * 0.35)
            & (g < r * 0.90)
            & (b > r * 0.20)
            & (b < r * 0.80)
            & (sat > 0.12)
            & (mx / 255.0 > 0.35)
            & ~np.any(list(masks.values()), axis=0)
        ],
        axis=0,
    )
    print('skin reference', skin_ref.round(1).tolist())

    if any((args.skin, args.primary, args.secondary, args.boot)):
        out = args.out or (ROOT / 'docs/evidence/gear-colours/variant.png')
        rgb = recolour(
            paint,
            masks,
            gear_pix,
            skin,
            skin_ref,
            args.skin or palettes['SKIN_TONES'][0],
            args.primary or palettes['GEAR_PRIMARY_COLORS'][0],
            args.secondary or palettes['GEAR_SECONDARY_COLORS'][0],
            args.boot or palettes['BOOT_COLORS'][0],
        )
        out.parent.mkdir(parents=True, exist_ok=True)
        Image.fromarray(rgb).save(out)
        print('wrote', out)
        return

    contact_sheet(paint, pattern, palettes, masks, gear_pix, skin, skin_ref, args.out or OUT)


if __name__ == '__main__':
    main()
