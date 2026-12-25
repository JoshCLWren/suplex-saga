# /// script
# requires-python = ">=3.11"
# dependencies = ["pillow"]
# ///
"""Draws the posing guides an art order is painted over: stick men with fixed limb lengths, both men of a move
in one shared space so they fit together. Run: uv run scripts/build-guide.py

Writes docs/guides/vertical_suplex_{1,2}.png (one man per cell), vertical_suplex_pairs.png (the two together)
and vertical_suplex.json (where each cell sits in the shared space).
"""
import json
from math import acos, atan2, cos, degrees, hypot, radians, sin
from pathlib import Path

from PIL import Image, ImageDraw

OUT, N, FLOOR = Path('docs/guides'), 768, 720
TORSO, THIGH, SHIN, UPPER, FORE, FOOT = 190, 150, 150, 110, 125, 55
COLOURS = {'attacker': ((35, 70, 160), (140, 170, 225)), 'opponent': ((205, 100, 20), (245, 190, 130))}

# Angles in degrees: 0 points down, 90 right, 180 up. (hip x, hip height), then torso (hip to neck),
# near and far leg (thigh, shin), near and far arm (upper, fore). `toes` is which way the feet point.
STAGES = [
    ('lock up', {
        'attacker': dict(hip=(-60, 270), torso=150, legs=[(40, -15), (-5, -40)], arms=['neck', 'hip'], toes=90),
        'opponent': dict(hip=(235, 285), torso=256, legs=[(-20, 5), (25, 10)], arms=[(-35, -80), (-70, -95)], toes=270),
    }),
    ('load', {
        'attacker': dict(hip=(-65, 225), torso=160, legs=[(65, -20), (25, -45)], arms=['neck', 'hip'], toes=90),
        'opponent': dict(hip=(215, 300), torso=252, legs=[(-30, 0), (15, 5)], arms=[(-45, -90), (-80, -100)], toes=270),
    }),
    ('halfway', {
        'attacker': dict(hip=(-30, 290), torso=183, legs=[(20, -5), (-15, -20)], arms=['neck', 'hip'], toes=90),
        'opponent': dict(hip=(70, 590), torso=300, legs=[(120, 105), (135, 125)], arms=[(-30, -75), (-55, -95)], toes=180),
    }),
    ('straight up', {
        'attacker': dict(hip=(0, 300), torso=180, legs=[(12, 0), (-14, -6)], arms=['neck', 'hip'], toes=90),
        'opponent': dict(hip=(15, 670), torso=0, legs=[(183, 180), (176, 178)], arms=[(-25, -45), (20, 40)], toes=90),
    }),
    ('falling', {
        'attacker': dict(hip=(-20, 190), torso=232, legs=[(75, -5), (55, -25)], arms=['neck', 'hip'], toes=90),
        'opponent': dict(hip=(-270, 390), torso=80, legs=[(262, 250), (272, 262)], arms=[(40, 20), (120, 100)], toes=0),
    }),
    ('impact', {
        'attacker': dict(hip=(10, 45), torso=268, legs=[(100, 70), (115, 60)], arms=[(285, 275), (80, 90)], toes=180),
        'opponent': dict(hip=(-300, 45), torso=90, legs=[(262, 275), (250, 290)], arms=[(75, 90), (280, 270)], toes=180),
    }),
]


def step(p: tuple[float, float], angle: float, length: float) -> tuple[float, float]:
    return p[0] + length * sin(radians(angle)), p[1] - length * cos(radians(angle))


def holds(man: dict, other: dict) -> dict:
    """Turns an arm given as 'neck' or 'hip' into the angles that put that hand on the other man."""
    chest = step(man['hip'], man['torso'], TORSO - 25)
    targets = {'neck': step(other['hip'], other['torso'], TORSO - 10), 'hip': step(other['hip'], other['torso'], 15)}
    arms = []
    for arm in man['arms']:
        if isinstance(arm, str):
            tx, ty = targets[arm]
            d = min(max(hypot(tx - chest[0], ty - chest[1]), FORE - UPPER + 1), UPPER + FORE - 1)
            way = degrees(atan2(tx - chest[0], chest[1] - ty))
            upper = way - degrees(acos((UPPER**2 + d**2 - FORE**2) / (2 * UPPER * d)))
            ex, ey = step(chest, upper, UPPER)
            hx, hy = step(chest, way, d)
            arm = (upper, degrees(atan2(hx - ex, ey - hy)))
        arms.append(arm)
    return {**man, 'arms': arms}


def joints(pose: dict) -> list[tuple[str, int, list[tuple[float, float]]]]:
    """Each limb as (which, thickness, points), far side first so the near side is drawn over it."""
    hip = pose['hip']
    neck = step(hip, pose['torso'], TORSO)
    chest = step(hip, pose['torso'], TORSO - 25)
    limbs = []
    for side, i in (('far', 1), ('near', 0)):
        thigh, shin = pose['legs'][i]
        knee = step(hip, thigh, THIGH)
        ankle = step(knee, shin, SHIN - 25)
        heel = step(ankle, shin, 25)
        limbs.append((side, 52, [hip, knee]))
        limbs.append((side, 38, [knee, ankle, heel, step(heel, pose['toes'], FOOT)]))
        if side == 'near':
            limbs.append(('torso', 92, [hip, chest]))
            limbs.append(('torso', 44, [chest, neck]))
        upper, fore = pose['arms'][i]
        elbow = step(chest, upper, UPPER)
        limbs.append((side, 36, [chest, elbow]))
        limbs.append((side, 28, [elbow, step(elbow, fore, FORE)]))
    return limbs


def draw(d: ImageDraw.ImageDraw, pose: dict, who: str, place) -> None:
    dark, light = COLOURS[who]
    for side, width, points in joints(pose):
        colour = light if side == 'far' else dark
        xy = [place(p) for p in points]
        d.line(xy, fill=colour, width=width, joint='curve')
        for x, y in xy:
            d.ellipse((x - width / 2, y - width / 2, x + width / 2, y + width / 2), fill=colour)


def extent(*poses: dict) -> tuple[float, float, float, float]:
    pts = [p for pose in poses for _, w, limb in joints(pose) for x, y in limb
           for p in ((x - w / 2, y - w / 2), (x + w / 2, y + w / 2))]
    return min(x for x, _ in pts), min(y for _, y in pts), max(x for x, _ in pts), max(y for _, y in pts)


def cell(pose: dict, who: str) -> tuple[Image.Image, tuple[int, int]]:
    """One man alone: centred, on the floor line if he touches the floor, else in the middle of the cell."""
    x0, y0, x1, y1 = extent(pose)
    assert x1 - x0 < N - 20 and y1 - y0 < N - 40, (who, x1 - x0, y1 - y0)
    dx = N / 2 - (x0 + x1) / 2
    floor = FLOOR if y0 < 40 and y1 < FLOOR else N / 2 + (y0 + y1) / 2
    im = Image.new('RGB', (N, N), 'white')
    d = ImageDraw.Draw(im)
    d.rectangle((0, 0, N - 1, N - 1), outline='black', width=2)
    d.line((0, FLOOR, N, FLOOR), fill=(120, 120, 120), width=3)
    draw(d, pose, who, lambda p: (p[0] + dx, floor - p[1]))
    return im, (round(dx), round(floor))


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    stages = [(name, {who: holds(men[who], men['opponent' if who == 'attacker' else 'attacker']) for who in men})
              for name, men in STAGES]
    places = {}
    for n, part in enumerate((stages[:4], stages[4:]), 1):
        sheet = Image.new('RGB', (4 * N, 2 * N), 'white')
        for col, (name, men) in enumerate(part):
            for row, who in enumerate(('attacker', 'opponent')):
                im, places[f'{name}/{who}'] = cell(men[who], who)
                sheet.paste(im, (col * N, row * N))
        sheet.save(OUT / f'vertical_suplex_{n}.png')
    pairs = Image.new('RGB', (3 * 1100, 2 * 1100), 'white')
    for i, (name, men) in enumerate(stages):
        panel = Image.new('RGB', (1100, 1100), 'white')
        d = ImageDraw.Draw(panel)
        x0, _, x1, _ = extent(*men.values())
        d.line((0, 1040, 1100, 1040), fill=(120, 120, 120), width=4)
        for who in ('opponent', 'attacker'):
            draw(d, men[who], who, lambda p: (p[0] + 550 - (x0 + x1) / 2, 1040 - p[1]))
        d.rectangle((0, 0, 1099, 1099), outline='black', width=3)
        d.text((20, 20), f'{i + 1} {name}', fill='black', font_size=44)
        pairs.paste(panel, (i % 3 * 1100, i // 3 * 1100))
    pairs.resize((1650, 1100)).save(OUT / 'vertical_suplex_pairs.png')
    (OUT / 'vertical_suplex.json').write_text(json.dumps(places, indent=1) + '\n')


if __name__ == '__main__':
    main()
