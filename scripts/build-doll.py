# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy", "pillow", "scipy"]
# ///
"""Cut Gemini's painted sheets (assets/sprites/parts) into game-ready layers (assets/sprites/doll).

Run from the repo root: uv run scripts/build-doll.py

Output cells are 384px. Bodies are 8x4 (cells 0-7 from body_*.png, 8-15 from moves_*.png, 16-23 from
poses2_*.png, 24-31 from throws_*.png), each with a matching *_mask.png whose grey value names the region: 40 skin, 80 leg skin, 120 trunks, 160 boots, 200 tape.
"""
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd

SRC, OUT = Path('assets/sprites/parts'), Path('assets/sprites/doll')
N, H = 768, 384
# eight faces a sheet, in the order of FACE_NAMES in paperDoll.ts, each with its eyebrow layer
FACE_SHEETS = (('faces', 'brow_layer'), ('faces2', 'brows2'), ('faces3', 'brows3'))
ROW2_SHIFT = 11  # the head sheets' second row was painted 11px high

SKIN, LEG, TRUNKS, BOOTS, TAPE, PAINTED = 40, 80, 120, 160, 200, 240
# 32 poses from the four sheets per body, then the feet-together stance from stand.png
STAND, CELLS, ROWS = 32, 33, 5


def load(name: str) -> np.ndarray:
    return np.array(Image.open(SRC / f'{name}.png').convert('RGB')).astype(int)


def cell(sheet: np.ndarray, i: int) -> np.ndarray:
    return sheet[i // 4 * N : (i // 4 + 1) * N, i % 4 * N : (i % 4 + 1) * N]


def head_cell(sheet: np.ndarray, i: int) -> np.ndarray:
    c = cell(sheet, i)
    return np.roll(c, ROW2_SHIFT, 0) if i > 3 else c


def is_bg(c: np.ndarray) -> np.ndarray:
    r, g, b = c[..., 0], c[..., 1], c[..., 2]
    flat = (r > 170) & (b > 170) & (g < 110)
    return flat | (nd.binary_dilation(flat, iterations=3) & (np.minimum(r, b) - g > 45) & (b > r * 0.55))


def shrink(rgb: np.ndarray, alpha: np.ndarray) -> Image.Image:
    a = alpha.astype(float)[..., None]
    small = (rgb * a).reshape(H, 2, H, 2, 3).sum((1, 3))
    weight = a.reshape(H, 2, H, 2, 1).sum((1, 3))
    out = np.where(weight > 0, small / np.maximum(weight, 1), 0)
    return Image.fromarray(np.dstack([out, weight * 63.75]).astype('uint8'))


def warm_red(c: np.ndarray) -> np.ndarray:
    r, g, b = c[..., 0], c[..., 1], c[..., 2]
    return (r > 112) & (g < r * 0.40) & (b < r * 0.42)


UPRIGHT = {0, 1, 2, 3, 4, 7, 8, 12, 13, 16, 19, 20, 21, 22, 25, 26, 27, 28, 29, 30, 31}
KNEEL, PIN, BRIDGE = 14, 15, 9
SITPULL, BELLYPULL, SIT = 17, 18, 23
THROWN, CLING = 24, 26
ARMS_UP = 4


def body_regions(c: np.ndarray, solid: np.ndarray, i: int, build: str) -> tuple[np.ndarray, tuple[int, int]]:
    """Label every body pixel, and return the hip point used to hang a belt."""
    yy, xx = np.mgrid[0:N, 0:N]
    red = nd.binary_opening(warm_red(c) & solid, iterations=2)
    # Poses where a boot touches the trunks need cutting apart before labelling.
    boots_zone = np.zeros_like(red)
    if i in UPRIGHT:
        boots_zone = yy > 505
    elif i == KNEEL:
        boots_zone = (yy > 590) & ((xx < 300) | (xx > 455))
    elif i == PIN:
        boots_zone = xx < 285
    elif i == BRIDGE:
        boots_zone = (yy > 555) & (xx > 420)
    elif i == SITPULL:
        boots_zone = (yy > (620 if build == 'giant' else 555)) | (xx > 420)
    elif i == BELLYPULL:
        boots_zone = xx < 330
    elif i == SIT:
        boots_zone = xx > 440
    elif i == THROWN:
        boots_zone = ((xx > 440) & (yy > 290)) | (xx > 545)
    if i == CLING:  # the raised knee and boot
        boots_zone |= (xx > 480) & (yy > 420)
    region = np.where(solid, SKIN, 0)
    region[red & boots_zone] = BOOTS
    lab, n = nd.label(nd.binary_closing(red & ~boots_zone, iterations=2))
    idx = range(1, n + 1)
    size = nd.sum(red, lab, idx)
    centre = [np.array(v) for v in nd.center_of_mass(lab > 0, lab, idx)]
    body_c = np.array(nd.center_of_mass(solid))
    if i == KNEEL:
        body_c = np.array([530, 330])
    trunks = max(range(n), key=lambda k: size[k] / (60 + np.linalg.norm(centre[k] - body_c)))
    for k in range(n):
        here = (lab == k + 1) & red
        if k == trunks or (i == KNEEL and 485 < centre[k][0] < 580 and centre[k][1] < 470 and not (centre[k][0] > 560 and centre[k][1] > 335)):
            region[here] = TRUNKS
        elif size[k] >= 2600:
            region[here] = BOOTS
        elif size[k] >= 220:
            # The first "average" sheet was painted with knee pads; they follow the boots.
            knee = i == 0 and build == 'average' and 500 < centre[k][0] < 600
            pad = knee or (i == 5 and centre[k][1] < 330 and centre[k][0] > 300) or (i == 6 and centre[k][1] > 470)
            region[here] = BOOTS if pad else TAPE
    for code in (TRUNKS, BOOTS):  # scraps of shading belong to the large red part they touch
        zone = nd.binary_dilation(region == code, iterations=7)
        region[zone & warm_red(c) & (region == SKIN)] = code

    skin = solid & (c[..., 0] > 150) & (c[..., 1] > c[..., 0] * 0.46) & (region == SKIN)
    sl, sn = nd.label(nd.binary_erosion(skin, iterations=2))
    by_trunks = nd.binary_dilation(region == TRUNKS, iterations=14)
    by_boots = nd.binary_dilation(region == BOOTS, iterations=14)
    for k in range(1, sn + 1):
        patch = sl == k
        area = patch.sum()
        if not 60 < area < 24000:
            continue
        low = i in UPRIGHT and nd.center_of_mass(patch)[0] > 515
        if i == BRIDGE and nd.center_of_mass(patch)[1] < 400:
            continue
        py, px = nd.center_of_mass(patch)
        sole = py > 682 or (i == 10 and py < 100) or (i in (6, 11) and px > 610)
        if sole:
            continue
        if low or ((patch & by_boots).any() and ((patch & by_trunks).any() or area < 9000)):
            region[nd.binary_dilation(patch, iterations=5) & (region == SKIN)] = LEG
    # Hands and wrists that rest near the legs in the seated and belly-down poses
    hands = {SITPULL: (yy < 430) & (xx > 320), BELLYPULL: xx > 525, THROWN: (yy < 288) & (xx > 410) & (xx < 530), SIT: (xx < 200) | ((yy < 545) & (xx > 470) & (xx < 545))}.get(i)
    if hands is not None:
        region[hands & np.isin(region, (TRUNKS, BOOTS)) & red] = TAPE
        region[hands & (region == LEG)] = SKIN
    if i == 5 and build in ('lean', 'giant'):  # their falling pose trails a hand where the others' boots are
        trailing = (xx < 360) & (yy > 380) & (lab != trunks + 1)
        region[trailing & np.isin(region, (BOOTS, TRUNKS)) & red] = TAPE
        region[trailing & (region == LEG) & (xx < (345 if build == 'giant' else 300))] = SKIN  # nearer the hip it is thigh
    hip = centre[trunks]
    return region, (round(float(hip[1]) / 2), round(float(hip[0]) / 2))


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    with ProcessPoolExecutor(5) as pool:
        jobs = [pool.submit(f) for f in (heads, back_heads, referee, clerk, contest, weapons, managers, items, food)]
        jobs += [pool.submit(body, b) for b in ('lean', 'average', 'heavyweight', 'giant')]
        jobs += [pool.submit(outfit, name) for name in ('fan', 'cop', 'banker', 'grocer')]
        jobs.append(pool.submit(cap))
        jobs.append(pool.submit(reaper))
        for job in jobs:
            job.result()


def claim_rims(c: np.ndarray, solid: np.ndarray, region: np.ndarray) -> np.ndarray:
    """Gear is painted red to be recoloured, and so are its dark outline and folds.

    Too dark to pass for gear red, they would be tinted as skin and leave a red rim round every boot.
    """
    r, g, b = c[..., 0], c[..., 1], c[..., 2]
    dark_red = solid & (r > 20) & (g < r * 0.36) & (b < r * 0.48) & np.isin(region, (SKIN, LEG))
    for code in (BOOTS, TRUNKS, TAPE):
        grown = nd.binary_dilation(region == code, mask=dark_red | (region == code), iterations=14)
        region[grown & dark_red] = code
        dark_red &= ~grown
    # red blended into white laces and soles is paler: take it only inside the gear or hard against it
    for code in (BOOTS, TRUNKS, TAPE):
        pale = solid & np.isin(region, (SKIN, LEG)) & (g < r * 0.62)
        region[nd.binary_closing(region == code, iterations=7) & pale] = code
        band = nd.binary_dilation(region == code, iterations=4)
        region[band & pale & (g < r * 0.54)] = code
    return region


def reach_edges(region: np.ndarray, solid: np.ndarray) -> np.ndarray:
    """Give unlabelled pixels, and the soft edge around the man, the nearest region.

    The mask is shrunk by sampling, the art by averaging, so an edge pixel can be visible with no label.
    """
    labelled = solid & (region > 0)
    near = nd.distance_transform_edt(~labelled, return_distances=False, return_indices=True)
    return region[near[0], near[1]] * nd.binary_dilation(labelled | solid, iterations=3)


def layer_regions(c: np.ndarray, solid: np.ndarray, whole: np.ndarray) -> np.ndarray:
    """Labels for part of a man who is already labelled whole."""
    near = nd.distance_transform_edt(whole == 0, return_distances=False, return_indices=True)
    region = np.where(solid, whole[tuple(near)], 0)
    # where the arm came off, its wrist tape would otherwise be printed on the chest
    region[(region == TAPE) & ~warm_red(c)] = SKIN
    return region


# Where the colour rules above misread the vertical suplex (lying, mirrored and inverted men they were not
# written for): per pose, (box in painted cell pixels, regions found there, what they really are)
SUPLEX_CELLS = 12


CYCLE_STEPS = 4


def cycle_cells(who: str, sheet_name: str, row: int) -> list[np.ndarray]:
    """The four steps of his walk or run, slid sideways so the neck stays put over the standing step's."""
    sheet = load(sheet_name)

    def neck_x(c: np.ndarray) -> int:
        ys, xs = np.nonzero(nd.binary_opening(~is_bg(c)))
        return int(np.median(xs[ys < ys.min() + 14]))

    home = neck_x(cell(load(f'body_{who}'), 1))
    steps = [cell(sheet, row * 4 + k) for k in range(CYCLE_STEPS)]
    return [np.roll(c, home - neck_x(c), 1) for c in steps]


def idle_cells(who: str, sheet_name: str, row: int) -> list[np.ndarray]:
    """His four breaths. All slid by the same amount, so his feet stay planted and only he moves."""
    sheet = load(sheet_name)

    def neck(c: np.ndarray) -> tuple[int, int]:
        ys, xs = np.nonzero(nd.binary_opening(~is_bg(c)))
        return int(np.median(xs[ys < ys.min() + 14])), int(ys.min())

    steps = [cell(sheet, row * 4 + k) for k in range(CYCLE_STEPS)]
    shift = neck(cell(load(f'body_{who}'), 1))[0] - neck(steps[0])[0]
    steps = [np.roll(c, shift, 1) for c in steps]
    print(who, 'idle necks', [neck(c) for c in steps])
    return steps


def tap_cells(sheet_name: str, row: int, floor: int) -> list[np.ndarray]:
    """Four frames of him slapping the mat, all dropped by the same amount onto the floor line."""
    sheet = load(sheet_name)
    steps = [cell(sheet, row * 4 + k) for k in range(CYCLE_STEPS)]
    drop = floor - max(int(np.nonzero(nd.binary_opening(~is_bg(c)))[0].max()) for c in steps)
    print(sheet_name, 'row', row, 'drop', drop)
    return [np.roll(c, drop, 0) for c in steps]


# The DDT frames are marked by hand: trunks and boot centres, and the outline of each thigh, on the average sheet.
# Frames 4 to 7 are read as painted, before they are mirrored.
DDT_PARTS = [
    ((340, 450), [(220, 650), (480, 640)], [[(268, 450), (345, 490), (345, 525), (290, 610), (225, 605), (225, 560), (255, 490)],
                                            [(385, 445), (440, 430), (525, 505), (525, 590), (435, 590), (425, 540), (355, 500)]]),
    ((397, 420), [(352, 640), (482, 620)], [[(335, 440), (455, 430), (530, 400), (570, 500), (555, 575), (455, 560), (432, 485), (450, 540), (435, 600), (370, 590), (355, 520)]]),
    ((290, 482), [(585, 462), (480, 612)], [[(340, 420), (465, 372), (540, 395), (520, 470), (470, 485), (420, 535), (375, 500)],
                                            [(268, 470), (340, 465), (445, 495), (475, 565), (420, 595), (385, 550), (285, 548)]]),
    ((327, 652), [(602, 602), (622, 672)], [[(365, 575), (500, 565), (550, 600), (548, 712), (420, 718), (340, 705), (355, 640)]]),
    ((550, 400), [(470, 640), (600, 650)], [[(432, 440), (500, 440), (520, 415), (600, 415), (605, 600), (540, 610), (510, 560), (510, 595), (432, 595)]]),
    ((492, 400), [(482, 645), (582, 665)], [[(385, 520), (430, 425), (480, 440), (555, 400), (560, 570), (540, 600), (430, 595), (388, 560)]]),
    ((400, 375), [(630, 492), (520, 622)], [[(365, 420), (425, 395), (470, 405), (580, 440), (580, 505), (500, 505), (455, 470), (510, 560), (470, 590), (415, 545), (368, 470)]]),
    ((277, 482), [(347, 245), (502, 345)], [[(232, 470), (250, 420), (300, 370), (295, 295), (385, 295), (390, 380), (375, 425), (420, 415), (432, 368), (505, 392), (485, 455), (425, 495), (330, 505), (290, 475)]]),
]
DDT_WRISTS = [
    [(435, 380), (500, 375)], [(397, 207)], [(292, 280)], [(237, 542), (235, 622)],
    [(335, 530), (393, 548)], [(204, 395), (264, 448)], [(140, 417), (240, 484)], [(392, 652), (482, 632)],
]
DDT_LIFT = 90  # the man planted on his head is moved up, or his head would hang out of the cell


def ddt_regions(c: np.ndarray, solid: np.ndarray, k: int, build: str) -> tuple[np.ndarray, tuple[int, int]]:
    """Label one DDT frame from the hand-read parts. The giant is the same pose a tenth bigger."""
    grow = 1.1 if build == 'giant' else 1.0

    def at(x: float, y: float) -> tuple[int, int]:
        x, y = 384 + (x - 384) * grow, 720 + (y - 720) * grow
        if k >= 4:
            x = N - 1 - x
        return round(x), round(y - (DDT_LIFT if k == 7 else 0))

    trunks, boots, legs = DDT_PARTS[k]
    outline = Image.new('L', (N, N), 0)
    for leg in legs:
        ImageDraw.Draw(outline).polygon([at(*p) for p in leg], fill=255)
    region = np.where(solid, SKIN, 0)
    marked = np.array(outline) > 0
    if k < 4:  # no arm comes near his thighs, so the outline can be generous
        marked = nd.binary_dilation(marked, iterations=10)
    region[solid & marked] = LEG
    red = nd.binary_opening(warm_red(c) & solid, iterations=2)
    lab, n = nd.label(red)
    seeds = [(at(*trunks), TRUNKS)] + [(at(*b), BOOTS) for b in boots]
    for part in range(1, n + 1):
        here = lab == part
        cy, cx = nd.center_of_mass(here)
        dist, code = min((float(np.hypot(cx - x, cy - y)), code) for (x, y), code in seeds)
        if dist < 85 * grow and here.sum() > 900:
            region[here] = code
        elif here.sum() >= 120 and min(np.hypot(cx - x, cy - y) for x, y in (at(*w) for w in DDT_WRISTS[k])) < 45 * grow:
            region[here] = TAPE  # only where a wrist is; other red marks are shading and outline
    for code in (TRUNKS, BOOTS):  # scraps of shading belong to the large red part they touch
        zone = nd.binary_dilation(region == code, iterations=7)
        region[zone & warm_red(c) & np.isin(region, (SKIN, LEG))] = code
    # the wedge of thigh between the trunks and the marked leg
    wedge = nd.binary_dilation(region == LEG, iterations=30) & nd.binary_dilation(region == TRUNKS, iterations=30)
    region[wedge & (region == SKIN)] = LEG
    return region, at(*trunks)


def fix_cycle(region: np.ndarray, c: np.ndarray) -> np.ndarray:
    """What the colour rules misread on walking and running men."""
    # a wrist band is solid: thin red is the outline of an arm, not tape
    region[(region == TAPE) & ~nd.binary_opening(region == TAPE, iterations=5)] = SKIN
    lab, n = nd.label(region == TAPE)
    for k in range(1, n + 1):
        patch = lab == k
        if c[patch, 1].mean() >= 40:  # tape is a purer red than the shadow under an arm
            region[patch] = SKIN
        elif nd.center_of_mass(patch)[0] > 450:  # a knee pad, not a wrist
            region[patch] = BOOTS
    # the far leg is painted in shadow, too dark to pass for skin: everything bare below the trunks is leg
    # but not the hands hanging past them, nor the soles
    low = int(np.nonzero(region == TRUNKS)[0].max()) - 10
    hands = nd.binary_dilation(region == TAPE, iterations=85)
    sole = int(np.nonzero(region)[0].max()) - 30
    bare = (region == SKIN) & ~hands
    bare[:low] = bare[sole:] = False
    region[bare] = LEG
    return region


def body(build: str) -> None:
    sheets = [load(f'{kind}_{build}') for kind in ('body', 'moves', 'poses2', 'throws')]
    # the average build also has the German suplex: eight more cells after standing
    # then A1-A4 again without their near arms, and those arms alone, to lie across the other man
    german = load('german_average') if build == 'average' else None
    layers = load('german_layers') if german is not None else None
    # and a vertical suplex in six stages, painted over the guides in docs/guides: the attacker, then the other man
    suplex = [load(f'suplex_average_{n}') for n in (1, 2)] if build == 'average' else []
    # the walk and then the run come after everything else
    n = ('lean', 'average', 'heavyweight', 'giant').index(build)
    pair = 'lean_average' if n < 2 else 'heavy_giant'
    cycles = [c for gait in ('walk', 'run') for c in cycle_cells(build, f'{gait}_{pair}', n % 2)]
    cycles += idle_cells(build, f'idle_{pair}', n % 2)
    taps = tap_cells(f'tap_{pair}', n % 2, 738 if build == 'giant' else 720)
    cycles += taps
    # the DDT: the man doing it, then the man taking it, who is painted facing left
    painted = load(f'ddt_{build}')
    ddt = [cell(painted, k) if k < 4 else cell(painted, k)[:, ::-1] for k in range(8)]
    ddt[7] = np.roll(ddt[7], -DDT_LIFT, axis=0)
    cycles += ddt
    first_step = CELLS + (16 + SUPLEX_CELLS if suplex else 0)
    cells = first_step + len(cycles)
    rows = -(-cells // 8)
    art, mask = Image.new('RGBA', (8 * H, rows * H)), Image.new('L', (8 * H, rows * H))
    hips, regions = [], []
    stand = cell(load('stand'), ('lean', 'average', 'heavyweight', 'giant').index(build))
    for i in range(cells):
        k = i - CELLS  # which painted-move cell, when not negative
        s = k - 16 if suplex and 16 <= k < 16 + SUPLEX_CELLS else -1  # which suplex cell, when not negative
        move_start = CELLS
        if i >= first_step:
            k, move_start, c = -1, CELLS, cycles[i - first_step]
        elif s >= 0:
            who, stage = divmod(s, 6)
            c = cell(suplex[stage // 4], who * 4 + stage % 4)
            if who:  # painted facing left; all art faces right, or his head would be on backwards
                c = c[:, ::-1]
            k = -1
        elif k >= 8:
            c = cell(layers, k - 8)
        elif k >= 0:
            c = cell(german, k)
        else:
            c = stand if i == STAND else cell(sheets[i // 8], i % 8)
        solid = nd.binary_opening(~is_bg(c))
        # standing is cut apart like the idle stance
        if k >= 8:
            # same man in the same place as A1-A4, so their labels carry over; guessing again dyes skin
            region, hip = layer_regions(c, solid, regions[move_start + k % 4]), hips[move_start + k % 4]
        else:
            upright = s in (0, 1, 2, 3, 6, 7) if s >= 0 else i == STAND or k in (0, 1, 4)
            extra = i - (first_step + len(cycles) - len(taps) - len(ddt))  # past the gaits and breaths
            lying = extra >= 0 and extra != len(taps)  # the DDT starts with him on his feet
            kind = 5 if lying else 0 if i >= first_step else i if i < STAND else 0 if upright else 5
            step = extra - len(taps)
            region, hip = ddt_regions(c, solid, step, build) if step >= 0 else body_regions(c, solid, kind, build)
            region = reach_edges(claim_rims(c, solid, region), solid)
            if (i >= first_step and extra < 0) or s >= 0:
                region = fix_cycle(region, c)
            if i == ARMS_UP:  # the lit armpit passes for yellow tape
                zone = region[250:315, 285:350]
                zone[zone == TAPE] = SKIN
        regions.append(region)
        hips.append(hip)
        at = (i % 8 * H, i // 8 * H)
        art.paste(shrink(c, solid), at)
        mask.paste(Image.fromarray(region.astype('uint8')[::2, ::2]), at)
    art.save(OUT / f'body_{build}.webp', quality=92, method=6)
    mask.save(OUT / f'body_{build}_mask.png', optimize=True)
    print(build, 'hips', hips)


def outfit_regions(name: str, c: np.ndarray, solid: np.ndarray, gait: bool) -> np.ndarray:
    """Label a clothed man: bare skin, and for the fan the red shirt that takes his colour."""
    r, g, b = c[..., 0], c[..., 1], c[..., 2]
    skin = (r > 90) & (g > r * 0.40) & (g < r * 0.85) & (b < r * 0.70) & (b > r * 0.28)
    # khaki trousers are yellower than skin, and banknotes and apron are greener
    khaki = (g >= r * 0.76) if name in ('grocer', 'banker') else False
    skin = skin & ~khaki
    region = np.where(solid, PAINTED, 0)
    # grow from the clear skin into its highlights and outlines, or they keep the painted man's tone
    warm = solid & (r > 35) & (r > g * (1.3 if name in ('grocer', 'banker') else 1.12)) & (r - b > 12)
    region[nd.binary_dilation(solid & nd.binary_opening(skin), mask=warm, iterations=7)] = SKIN
    if name == 'fan':
        shirt = solid & (r > 60) & (g < r * 0.38) & (b < r * 0.40)
        # only the shirt is that big: the red shading on his hands must stay skin
        lab, count = nd.label(nd.binary_opening(shirt, iterations=2))
        big = [k + 1 for k, size in enumerate(nd.sum(lab > 0, lab, range(1, count + 1))) if size > 900]
        shirt = np.isin(lab, big)
        region[shirt] = TRUNKS
        region = claim_rims(c, solid, region)
        if gait:
            region[(region == TRUNKS) & ~nd.binary_dilation(shirt, iterations=8)] = SKIN
    return region


def outfit(name: str) -> None:
    """Clothed bodies: bare skin takes the man's tone, a red shirt his colour, and the rest stays as painted."""
    sheets = [load(f'{kind}_{name}') for kind in ('body', 'moves', 'poses2', 'throws')]
    pair = 'fan_cop' if name in ('fan', 'cop') else 'banker_grocer'
    cycles = [c for gait in ('walk', 'run') for c in cycle_cells(name, f'{gait}_{pair}', ('fan', 'cop', 'banker', 'grocer').index(name) % 2)]
    rows = -(-(CELLS + len(cycles)) // 8)
    art, mask = Image.new('RGBA', (8 * H, rows * H)), Image.new('L', (8 * H, rows * H))
    stand = cell(load('stand'), 4 + ('cop', 'banker', 'grocer', 'fan').index(name))
    for i in range(CELLS + len(cycles)):
        c = cycles[i - CELLS] if i >= CELLS else stand if i == STAND else cell(sheets[i // 8], i % 8)
        solid = nd.binary_opening(~is_bg(c))
        region = outfit_regions(name, c, solid, i >= CELLS)
        region = reach_edges(region, solid)
        at = (i % 8 * H, i // 8 * H)
        art.paste(shrink(c, solid), at)
        mask.paste(Image.fromarray(region.astype('uint8')[::2, ::2]), at)
    art.save(OUT / f'body_{name}.webp', quality=92, method=6)
    mask.save(OUT / f'body_{name}_mask.png', optimize=True)


CAP_WIDTH, CAP_CENTRE_X, CAP_PEAK_Y = 366, 390, 322  # in the 768px cell the faces are painted in


def cap() -> None:
    c = load('cap_cop')
    art = shrink(c, nd.binary_opening(~is_bg(c)))
    art = art.crop(art.getbbox())
    # painted far larger than a head: seat it with the crown over the scalp and the peak at the brow
    width = CAP_WIDTH // 2
    art = art.resize((width, round(art.height * width / art.width)), Image.LANCZOS)
    seated = Image.new('RGBA', (H, H))
    seated.paste(art, (CAP_CENTRE_X // 2 - width // 2, CAP_PEAK_Y // 2 - art.height))
    seated.save(OUT / 'cap_cop.webp', quality=92, method=6)


def referee() -> None:
    sheet = load('referee')
    strip = Image.new('RGBA', (8 * H, H))
    for i in range(8):
        c = cell(sheet, i)
        strip.paste(shrink(c, nd.binary_opening(~is_bg(c))), (i * H, 0))
    strip.save(OUT / 'referee.webp', quality=92, method=6)


def clerk() -> None:
    """The supermarket clerk and his mop: eight cells, four across."""
    eight_cells('clerk_mop', 'clerk_mop')


def reaper() -> None:
    """The grim reaper behind a Supernatural man: rising, swinging, laughing and fading."""
    eight_cells('reaper_fx', 'reaper', pure_bg)


def pure_bg(c: np.ndarray) -> np.ndarray:
    """His eyes and smoke are purple, close to the backdrop, so key only the backdrop itself and its fringe."""
    r, g, b = c[..., 0], c[..., 1], c[..., 2]
    flat = (r > 225) & (b > 225) & (g < 45)
    return flat | (nd.binary_dilation(flat, iterations=2) & (np.minimum(r, b) - g > 120))


def eight_cells(name: str, out: str, backdrop=is_bg) -> None:
    sheet = load(name)
    strip = Image.new('RGBA', (4 * H, 2 * H))
    for i in range(8):
        c = cell(sheet, i)
        strip.paste(shrink(c, nd.binary_opening(~backdrop(c))), (i % 4 * H, i // 4 * H))
    strip.save(OUT / f'{out}.webp', quality=92, method=6)


def contest() -> None:
    """The contests with a loud fan, four cells across: a row for each build (arm up, winning, losing,
    waiting to be punched), two rows of the fan, then the table at rest and rocking."""
    art, mask = Image.new('RGBA', (4 * H, 7 * H)), Image.new('L', (4 * H, 6 * H))
    men = [(build, load(f'contest_{pair}'), row) for pair, builds in (('lean_average', ('lean', 'average')), ('heavy_giant', ('heavyweight', 'giant'))) for row, build in enumerate(builds)]
    cells = [(build, cell(sheet, row * 4 + k)) for build, sheet, row in men for k in range(4)]
    fan = load('contest_fan')
    cells += [('fan', cell(fan, k)) for k in range(8)]
    for i, (who, c) in enumerate(cells):
        solid = nd.binary_opening(~is_bg(c))
        region = outfit_regions('fan', c, solid, False) if who == 'fan' else claim_rims(c, solid, body_regions(c, solid, 0, who)[0])
        at = (i % 4 * H, i // 4 * H)
        art.paste(shrink(c, solid), at)
        mask.paste(Image.fromarray(reach_edges(region, solid).astype('uint8')[::2, ::2]), at)
    table = load('contest_table')
    for k, painted in enumerate((0, 2)):
        c = cell(table, painted)
        art.paste(shrink(c, nd.binary_opening(~is_bg(c))), (k * H, 6 * H))
    art.save(OUT / 'contest.webp', quality=92, method=6)
    mask.save(OUT / 'contest_mask.png', optimize=True)


def weapons() -> None:
    """Every weapon spans x 16-368 of its cell with the grip on the left, so one pivot suits them all."""
    sheet = load('weapons')
    strip = Image.new('RGBA', (8 * H, H))
    for i in range(8):
        c = cell(sheet, i)
        art = shrink(c, nd.binary_opening(~is_bg(c)))
        art = art.crop(art.getbbox())
        if i == 4:  # the pipe was painted with its big fitting at the grip end; hold the plain end
            art = art.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
        art = art.resize((352, round(art.height * 352 / art.width)), Image.Resampling.LANCZOS)
        strip.paste(art, (i * H + 16, (H - art.height) // 2))
    strip.save(OUT / 'weapons.webp', quality=92, method=6)


def managers() -> None:
    """Four men by four poses: standing, offering, shouting, knocked flat."""
    sheets = [load('managers'), load('managers2')]
    art = Image.new('RGBA', (4 * H, 4 * H))
    for i in range(16):
        c = cell(sheets[i // 8], i % 8)
        art.paste(shrink(c, nd.binary_opening(~is_bg(c))), (i % 4 * H, i // 4 * H))
    art.save(OUT / 'managers.webp', quality=92, method=6)
    other_colours(art, [[(col * H, 0, (col + 1) * H, 4 * H)] for col in range(4)]).save(OUT / 'managers_alt.webp', quality=92, method=6)
    manager_moves()


MANAGER_ACTS = 12  # four steps of his walk, then eight things he does at ringside


def manager_moves() -> None:
    """One run of twelve per man: walk, then cheer, clap, point, shout, argue, jab, knuckles, rest."""
    walks = [load('managers_walk_1'), load('managers_walk_2')]
    columns = 8
    art = Image.new('RGBA', (columns * H, 4 * MANAGER_ACTS // columns * H))
    boxes: list[list[tuple[int, int, int, int]]] = []
    for man, name in enumerate(('suit', 'coach', 'leopard', 'purple')):
        ring = load(f'managers_ring_{name}')
        cells = [cell(walks[man // 2], man % 2 * 4 + k) for k in range(4)] + [cell(ring, k) for k in range(8)]
        boxes.append([])
        for k, c in enumerate(cells):
            i = man * MANAGER_ACTS + k
            x, y = i % columns * H, i // columns * H
            art.paste(shrink(c, nd.binary_opening(~is_bg(c))), (x, y))
            boxes[man].append((x, y, x + H, y + H))
    art.save(OUT / 'manager_moves.webp', quality=92, method=6)
    other_colours(art, boxes).save(OUT / 'manager_moves_alt.webp', quality=92, method=6)


def other_colours(art: Image.Image, per_man: list[list[tuple[int, int, int, int]]]) -> Image.Image:
    """The same four men dressed differently, so a rival with your manager is not his twin.

    Only clothes change: skin is painted at hues 8-28, and none of these ranges touches it.
    """
    hsv = np.array(art.convert('RGB').convert('HSV'), float)
    hue, sat, val = hsv[..., 0] * 360 / 255, hsv[..., 1] / 255, hsv[..., 2] / 255
    cold = (hue > 180) | (sat < 0.12)
    # per man: which pixels are his clothes, then their new hue and least saturation
    swaps = (
        (cold & (sat < 0.3) & (val > 0.12) & (val < 0.62), 350, 0.55),  # grey suit to burgundy
        ((hue > 190) & (hue < 265) & (sat > 0.2), 2, 0.6),  # navy tracksuit to red
        ((hue >= 29) & (hue < 62) & (sat > 0.2), 212, 0.45),  # tan snakeskin to blue
        ((hue > 240) & (hue < 335) & (sat > 0.2), 172, 0.5),  # purple sequins to teal
    )
    for col, (clothes, new_hue, least) in enumerate(swaps):
        where = np.zeros(hue.shape, bool)
        for left, top, right, bottom in per_man[col]:
            where[top:bottom, left:right] = clothes[top:bottom, left:right]
        hsv[..., 0][where] = new_hue * 255 / 360
        hsv[..., 1][where] = np.maximum(hsv[..., 1][where], least * 255)
    out = Image.fromarray(hsv.astype(np.uint8), 'HSV').convert('RGB').convert('RGBA')
    out.putalpha(art.getchannel('A'))
    return out


def items() -> None:
    """Each item is centred in its cell, 176px on its long side."""
    sheet = load('items')
    side = 192
    strip = Image.new('RGBA', (8 * side, side))
    for i in range(8):
        c = cell(sheet, i)
        art = shrink(c, nd.binary_opening(~is_bg(c)))
        art = art.crop(art.getbbox())
        k = 176 / max(art.size)
        art = art.resize((round(art.width * k), round(art.height * k)), Image.Resampling.LANCZOS)
        strip.paste(art, (i * side + (side - art.width) // 2, (side - art.height) // 2))
    strip.save(OUT / 'items.webp', quality=92, method=6)


def food() -> None:
    """Sixteen cells: the eight whole foods, then the same eight bursting."""
    side = 192
    strip = Image.new('RGBA', (8 * side, 2 * side))
    for row, name in enumerate(('food', 'food_splat')):
        sheet = load(name)
        for i in range(8):
            c = cell(sheet, i)
            art = shrink(c, nd.binary_opening(~is_bg(c)))
            art = art.crop(art.getbbox())
            k = 180 / max(art.size)
            art = art.resize((round(art.width * k), round(art.height * k)), Image.Resampling.LANCZOS)
            strip.paste(art, (i * side + (side - art.width) // 2, row * side + (side - art.height) // 2))
    strip.save(OUT / 'food.webp', quality=92, method=6)


def back_heads() -> None:
    """Heads from behind: a bald head, then each hair style and each piece of headgear as a layer over it."""
    a, b = load('back_hair_a'), load('back_hair_b')
    bald = cell(b, 6)
    yy, xx = np.mgrid[0:N, 0:N]
    neck = (yy < 560) | (((xx - 374) / 100) ** 2 + ((yy - 560) / 46) ** 2 < 1)

    def layer(c: np.ndarray, gear: bool) -> Image.Image:
        solid = nd.binary_opening(~is_bg(c))
        diff = solid & ((np.abs(c - bald).sum(2) > 70) | is_bg(bald))
        if not gear:  # hair is dark; the shaved sides and the neck are skin
            diff &= c[..., 0] < 172
        core = nd.binary_opening(diff, iterations=3)
        keep = nd.binary_propagation(core, mask=diff & nd.binary_dilation(core, iterations=9))
        lab, n = nd.label(nd.binary_dilation(keep, iterations=3))
        sizes = nd.sum(keep, lab, range(1, n + 1))
        keep &= np.isin(lab, [k + 1 for k in range(n) if sizes[k] >= max(sizes) * 0.06])
        keep = nd.binary_closing(np.pad(keep, 12), iterations=5)[12:-12, 12:-12] & solid
        return shrink(c, nd.binary_fill_holes(keep) & solid if gear else keep)

    cells = [shrink(bald, nd.binary_opening(~is_bg(bald)) & neck)]
    cells += [layer(cell(a, i), False) for i in range(8)] + [layer(cell(b, i), False) for i in range(3)]
    cells += [layer(cell(b, i), True) for i in (3, 4, 5, 7)]
    strip = Image.new('RGBA', (8 * H, 2 * H))
    for k, art in enumerate(cells):
        strip.paste(art, (k % 8 * H, k // 8 * H))
    strip.save(OUT / 'backs.webp', quality=92, method=6)


HAIR_REF = np.array((112, 64, 34))  # the brown the game dyes from; the same value is in paperDoll.ts


def loose(name: str, i: int) -> Image.Image:
    """A piece painted on its own in green: drop the background and turn its light and shade brown."""
    c = head_cell(load(name), i)
    solid = nd.binary_opening(~is_bg(c))
    light = c[..., 1].astype(float)
    # pale specks along an edge would dye as white flecks, so no edge is lighter than the paint inside it
    inner = nd.binary_erosion(solid, iterations=4)
    near = nd.distance_transform_edt(~inner, return_distances=False, return_indices=True)
    light = np.where(inner, light, np.minimum(light, light[near[0], near[1]]))
    brown = np.clip(HAIR_REF * np.minimum(light / np.median(light[solid]), 1.3)[..., None], 0, 255)
    return shrink(brown, solid)


def heads() -> None:
    hair_a, hair_b, beard = (load(n) for n in ('hair_a', 'hair_b', 'facial_hair'))
    scalp = np.median([head_cell(beard, i) for i in range(7)], 0)
    chin = np.median([head_cell(hair_a, i) for i in (0, 2, 3, 4, 6, 7)] + [head_cell(hair_b, i) for i in (0, 2, 5, 6, 7)], 0)
    base = np.where(np.arange(N)[:, None, None] < 390, scalp, chin)

    strip = Image.new('RGBA', (8 * H, len(FACE_SHEETS) * H))
    skulls = np.zeros((N, N), bool)
    yy, xx = np.mgrid[0:N, 0:N]
    for row, (name, _) in enumerate(FACE_SHEETS):
        faces = load(name)
        for i in range(8):
            c = head_cell(faces, i)
            # some jaws came with a pink glow round them: skin is never bluer than it is green
            glow = nd.binary_dilation(is_bg(c), iterations=12) & (c[..., 2] - c[..., 1] > 25)
            solid = nd.binary_opening(~is_bg(c) & ~glow)
            strip.paste(shrink(c, solid), (i * H, row * H))
            skulls |= solid
    strip.save(OUT / 'faces.webp', quality=92, method=6)

    def overlay(sheet: np.ndarray, i: int) -> Image.Image:
        c = head_cell(sheet, i)
        bg = is_bg(c)
        diff = (np.abs(c - base).sum(2) > 70) & ~bg
        core = nd.binary_opening(diff, iterations=3)
        keep = nd.binary_propagation(core, mask=diff & nd.binary_dilation(core, iterations=9))
        lab, n = nd.label(nd.binary_dilation(keep, iterations=3))
        sizes = nd.sum(keep, lab, range(1, n + 1))
        keep &= np.isin(lab, [k + 1 for k in range(n) if sizes[k] >= max(sizes) * 0.5])
        padded = np.pad(keep, 12)
        keep = nd.binary_closing(padded, iterations=7)[12:-12, 12:-12] & ~bg
        if i != 3:  # everything except the mask is solid
            keep = nd.binary_fill_holes(keep)
        if i == 3:  # the mask: stretch its edge over the whole head, holes left open
            worn = nd.binary_fill_holes(keep)
            chin = np.where(worn.any(1))[0][-1] - 8
            extra = skulls & ~worn & (yy < chin)
            near = nd.distance_transform_edt(~nd.binary_erosion(keep, iterations=4), return_distances=False, return_indices=True)
            c = np.where(extra[..., None], c[near[0], near[1]], c)
            keep = keep | extra
        return shrink(c, keep)

    def stubble() -> Image.Image:
        c = head_cell(beard, 3)
        dark = np.clip((base - c).sum(2) / 200, 0, 1) * ((yy > 440) & (yy < 575) & (xx > 290) & (xx < 535))
        dark[is_bg(c)] = 0
        small = dark.reshape(H, 2, H, 2).mean((1, 3))
        rgb = np.full((H, H, 3), (92, 56, 34))
        return Image.fromarray(np.dstack([rgb, small * 230]).astype('uint8'))

    sheets = {
        'hair': [loose('hair_layer_a', i) for i in range(8)] + [loose('hair_layer_b', i) for i in range(3)],
        'gear': [overlay(hair_b, i) for i in range(3, 8)] + [overlay(beard, 7)],
        'beards': [stubble() if i == 3 else loose('beard_layer', i) for i in range(7)],
        'brows': [loose(brows, i) for _, brows in FACE_SHEETS for i in range(8)],
    }
    for name, cells in sheets.items():
        # the game reads faces and brows eight to a row; the other sheets are one long strip
        columns = 8 if name == 'brows' else len(cells)
        sheet = Image.new('RGBA', (columns * H, len(cells) // columns * H))
        for k, art in enumerate(cells):
            sheet.paste(art, (k % columns * H, k // columns * H))
        sheet.save(OUT / f'{name}.webp', quality=92, method=6)


if __name__ == '__main__':
    main()
