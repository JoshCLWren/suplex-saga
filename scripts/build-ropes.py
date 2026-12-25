# /// script
# requires-python = ">=3.11"
# dependencies = ["pillow"]
# ///
"""Splits each ring's painted ropes into the layers men stand between.

The ring without ropes is `ring_<name>_bare`; the ropes alone are `assets/sprites/parts/ropes_<name>.png`.
`arena_<name>_back.webp`  the far ropes, behind everybody
`arena_<name>_ropes.webp` the side ropes, in front of partners on the apron, behind the men in the ring
`arena_<name>_posts.webp` the near posts, which partners on the apron stand behind
`arena_<name>_front.webp` the near ropes, which everybody in the ring stands behind

Points are fractions of the picture, for the left side. Every ring is painted symmetrically.
"""

from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageOps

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


PARTS = BACKGROUNDS.parent / 'sprites' / 'parts'


def rope_art(name: str) -> Image.Image:
    """The painted ropes with the magenta behind them cleared."""
    art = Image.open(PARTS / f'ropes_{name.removeprefix("arena_")}.png').convert('RGB')
    r, g, b = art.split()
    magenta = ImageChops.multiply(
        ImageChops.multiply(r.point(lambda v: 255 if v > 150 else 0), b.point(lambda v: 255 if v > 150 else 0)),
        g.point(lambda v: 255 if v < 120 else 0),
    )
    # shave the outline too, or a pink rim shows round every rope
    alpha = ImageChops.invert(magenta.filter(ImageFilter.MaxFilter(3)))
    out = art.convert('RGBA')
    out.putalpha(alpha)
    return out


def symmetric_mask(size: tuple[int, int], cut: dict[str, list[Line]], front: list[Line], thickness: float) -> Image.Image:
    w, h = size
    mask = Image.new('L', size, 0)
    draw = ImageDraw.Draw(mask)
    for x0, y0, x1, y1 in cut.get('lines', []):
        if x1 >= 0.39:
            continue  # that one is a near rope, which belongs to the front layer
        draw.line((x0 * w, y0 * h, x1 * w, y1 * h), fill=255, width=round(h * 0.024))
    for x, y, rx, ry in cut.get('pads', []):
        draw.ellipse(((x - rx * 1.4) * w, (y - ry * 1.4) * h, (x + rx * 1.4) * w, (y + ry * 1.4) * h), fill=255)
    for x0, y0, x1, y1 in front:
        corners = [(x0, y0 - thickness), (x1, y1 - thickness), (x1, y1 + thickness), (x0, y0 + thickness)]
        draw.polygon([(x * w, y * h) for x, y in corners], fill=255)
    return ImageChops.lighter(mask, ImageOps.mirror(mask))


def layer(art: Image.Image, mask: Image.Image, name: str) -> None:
    out = art.copy()
    out.putalpha(ImageChops.multiply(art.getchannel('A'), mask))
    out.save(BACKGROUNDS / f'{name}.webp', quality=90, method=6)


def main() -> None:
    for name, cut in ROPES.items():
        art = rope_art(name)
        front = symmetric_mask(art.size, {}, FRONT.get(name, []), FRONT_THICKNESS.get(name, 0) * 0.65)
        side = ImageChops.subtract(symmetric_mask(art.size, cut, [], 0), front)
        layer(art, side, f'{name}_ropes')
        layer(art, ImageChops.invert(ImageChops.lighter(side, front)), f'{name}_back')
        if name in FRONT:
            layer(art, front, f'{name}_front')

        w, h = art.size
        posts = Image.new('L', art.size, 0)
        draw = ImageDraw.Draw(posts)
        for x0, y0, x1, y1 in cut['boxes']:
            draw.rectangle((x0 * w, y0 * h, x1 * w, y1 * h), fill=255)
        bare = Image.open(BACKGROUNDS / f'ring_{name.removeprefix("arena_")}_bare.png').convert('RGBA')
        layer(bare, ImageChops.lighter(posts, ImageOps.mirror(posts)), f'{name}_posts')
        print(name)


if __name__ == '__main__':
    main()
