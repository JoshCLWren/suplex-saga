# /// script
# requires-python = ">=3.11"
# dependencies = ["pillow"]
# ///
"""Cuts the ropes and near posts out of each painted ring.

`<ring>_ropes.webp` is the side ropes and posts, which partners on the apron stand behind.
`<ring>_front.webp` is the near ropes, which everybody in the ring stands behind.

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

# The near ropes, from the left corner pad to the middle of the ring. The warehouse ones sag in steps.
FRONT: dict[str, list[Line]] = {
    'arena_warehouse': [
        (0.128, 0.6375, 0.318, 0.6425), (0.318, 0.6435, 0.408, 0.6445), (0.408, 0.6455, 0.502, 0.6455),
        (0.128, 0.707, 0.292, 0.7105), (0.291, 0.7125, 0.373, 0.7135), (0.372, 0.7145, 0.502, 0.7145),
        (0.128, 0.776, 0.208, 0.7785), (0.206, 0.78, 0.292, 0.78), (0.291, 0.7825, 0.37, 0.7825), (0.37, 0.7845, 0.502, 0.7845),
    ],
    'arena_stadium': [(0.108, 0.579, 0.502, 0.579), (0.108, 0.678, 0.502, 0.678), (0.108, 0.776, 0.502, 0.776)],
}
FRONT_THICKNESS = {'arena_warehouse': 0.0112, 'arena_stadium': 0.0135}


def cut_front(name: str) -> None:
    art = Image.open(BACKGROUNDS / f'{name}.png').convert('RGB')
    w, h = art.size
    mask = Image.new('L', art.size, 0)
    draw = ImageDraw.Draw(mask)
    half = FRONT_THICKNESS[name] / 2
    for x0, y0, x1, y1 in FRONT[name]:
        corners = [(x0, y0 - half), (x1, y1 - half), (x1, y1 + half), (x0, y0 + half)]
        draw.polygon([(x * w, y * h) for x, y in corners], fill=255)
    mask = ImageChops.lighter(mask, ImageOps.mirror(mask))
    out = Image.composite(art, Image.new('RGB', art.size), mask).convert('RGBA')
    out.putalpha(mask)
    out.save(BACKGROUNDS / f'{name}_front.webp', quality=92)


def main() -> None:
    for name in FRONT:
        cut_front(name)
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
