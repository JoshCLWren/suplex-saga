# /// script
# requires-python = ">=3.11"
# dependencies = ["pillow"]
# ///
"""Cuts the side ropes and near posts out of each painted ring, so partners can stand behind them.

Points are fractions of the picture, for the left side. Every ring is painted symmetrically.
"""

from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageOps

BACKGROUNDS = Path(__file__).resolve().parent.parent / 'assets' / 'backgrounds'
Line = tuple[float, float, float, float]

ROPES: dict[str, dict[str, list[Line]]] = {
    'arena_indie': {
        'lines': [(0, 0.505, 0.152, 0.477), (0, 0.602, 0.152, 0.55), (0, 0.698, 0.152, 0.62)],
        'boxes': [(0.135, 0.445, 0.15, 0.67)],
        'pads': [],
    },
    'arena_warehouse': {
        'lines': [
            (0.135, 0.623, 0.245, 0.575), (0.135, 0.692, 0.245, 0.625), (0.135, 0.762, 0.245, 0.675),
            (0.13, 0.637, 0.4, 0.64), (0.13, 0.707, 0.4, 0.709), (0.13, 0.772, 0.4, 0.778),
            (0.078, 0.637, 0.112, 0.632), (0.078, 0.708, 0.112, 0.701), (0.078, 0.782, 0.112, 0.771),
        ],
        'boxes': [(0.058, 0.61, 0.077, 0.95)],
        'pads': [(0.125, 0.633, 0.016, 0.022), (0.125, 0.702, 0.016, 0.022), (0.125, 0.77, 0.016, 0.022)],
    },
    'arena_stadium': {
        'lines': [
            (0.12, 0.566, 0.258, 0.533), (0.12, 0.658, 0.258, 0.592), (0.115, 0.757, 0.258, 0.642),
            (0.11, 0.577, 0.4, 0.577), (0.11, 0.677, 0.4, 0.677), (0.11, 0.777, 0.4, 0.777),
            (0.047, 0.58, 0.085, 0.577), (0.047, 0.682, 0.085, 0.676), (0.047, 0.781, 0.085, 0.773),
        ],
        'boxes': [(0.023, 0.53, 0.047, 1)],
        'pads': [(0.103, 0.577, 0.02, 0.028), (0.103, 0.675, 0.02, 0.028), (0.103, 0.772, 0.02, 0.028)],
    },
}


def main() -> None:
    for name, cut in ROPES.items():
        art = Image.open(BACKGROUNDS / f'{name}.png').convert('RGB')
        w, h = art.size
        mask = Image.new('L', art.size, 0)
        draw = ImageDraw.Draw(mask)
        for x0, y0, x1, y1 in cut['lines']:
            draw.line((x0 * w, y0 * h, x1 * w, y1 * h), fill=255, width=round(h * 0.013))
        for x0, y0, x1, y1 in cut['boxes']:
            draw.rectangle((x0 * w, y0 * h, x1 * w, y1 * h), fill=255)
        for x, y, rx, ry in cut['pads']:
            draw.ellipse(((x - rx) * w, (y - ry) * h, (x + rx) * w, (y + ry) * h), fill=255)
        mask = ImageChops.lighter(mask, ImageOps.mirror(mask))
        out = Image.composite(art, Image.new('RGB', art.size), mask).convert('RGBA')
        out.putalpha(mask)
        out.save(BACKGROUNDS / f'{name}_ropes.webp', quality=88)
        print(name)


if __name__ == '__main__':
    main()
