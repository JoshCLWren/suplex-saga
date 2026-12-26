# /// script
# dependencies = ["pillow", "numpy", "scipy", "opencv-python-headless"]
# ///
"""Cuts the two-man vertical suplex into game layers.

Writes assets/sprites/pairs/suplex_{a,b,front}_{build}.webp with a region mask each, and
src/data/moves/suplexPair.json: where every layer and head goes, for all sixteen pairings.
Positions are in "cell" pixels of the painted sheets (768x1024 a cell, eight cells).
"""
import json
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageChops, ImageFilter
from scipy import ndimage as nd

ROOT = Path(__file__).resolve().parent.parent
PARTS = ROOT / 'assets/sprites/parts'
OUT = ROOT / 'assets/sprites/pairs'
BUILDS = ['lean', 'average', 'heavyweight', 'giant']
SKIN, TRUNKS, BOOTS, TAPE, PAINTED = 40, 120, 160, 200, 240
# the giant being thrown was painted elsewhere in his cells: his necks and position, read by eye (half size)
NB = [(220, 238), (598, 248), (925, 186), (1258, 198), (230, 776), (590, 784), (1060, 931), (1375, 971)]
NG = [(190, 195), (538, 212), (895, 172), (1240, 155), (230, 835), (655, 800), (1040, 955), (1325, 965)]
NUDGE = [(150, -20), (150, -20), (110, -40), (90, -50), (10, -190), (-20, -170), (-30, -60), (0, 0)]


MOVES = {
    # at: move time each picture comes up. headsA/B: degrees clockwise, 1 = he looks left. Read off the sheets.
    'suplex': {
        'id': 'snap_suplex', 'out': 'suplexPair',
        'at': [220, 460, 680, 860, 1060, 1260, 1400, 1650],
        'headsA': [[10], [30], [-15], [-10], [0], [-40], [90, 1], [90, 1]],
        'headsB': [[-35, 1], [-70, 1], [-30, 1], [-20, 1], [180, 1], [150, 1], [-150], [-90]],
        'planted': [250, 268, 304, 322, 396, 598, None, None],
        'mirrored': [6, 7], 'shrunk': True, 'headOver': [6], 'end': -0.8,
    },
    'body_slam': {
        'id': 'body_slam', 'out': 'bodySlamPair',
        'at': [200, 420, 640, 860, 1100, 1300, 1480, 1900],
        'headsA': [[10], [20], [5], [0], [-10], [20], [25], [0]],
        'headsB': [[-10, 1], [-55, 1], [-10], [-45], [180, 1], [-130], [-90], [-90]],
        'mirrored': [], 'shrunk': False, 'headOver': [], 'end': 0.4,
    },
}


def load(name: str) -> Image.Image:
    path = PARTS / f'{name}.png'
    im = Image.open(path if path.exists() else PARTS / f'{name}.webp').convert('RGB')
    r, g, b = im.split()
    key = ImageChops.multiply(ImageChops.multiply(r.point(lambda v: 255 if v > 170 else 0), b.point(lambda v: 255 if v > 170 else 0)),
                              g.point(lambda v: 255 if v < 110 else 0))
    out = im.convert('RGBA')
    out.putalpha(ImageChops.invert(key.filter(ImageFilter.MaxFilter(3))))
    return out


def box(k: int) -> tuple[int, int, int, int]:
    return ((k % 4) * 768, (k // 4) * 1024, (k % 4 + 1) * 768, (k // 4 + 1) * 1024)


def cells(sheet: Image.Image) -> list[np.ndarray]:
    return [np.array(sheet.crop(box(k))) for k in range(8)]


def area(a: np.ndarray) -> int:
    return int((a[..., 3] > 0).sum())


def small_by(a: list[np.ndarray]) -> float:
    """The last picture was painted smaller than the standing ones: by how much."""
    return (max(area(c) for c in a[:4]) / area(a[7])) ** 0.5


def resize_about(c: np.ndarray, f: float) -> np.ndarray:
    im = Image.fromarray(c)
    big = im.resize((round(768 * f), round(1024 * f)), Image.LANCZOS)
    out = Image.new('RGBA', (768, 1024))
    out.paste(big, (384 - round(384 * f), 860 - round(860 * f)), big)
    return np.array(out)


def mass(a: np.ndarray) -> np.ndarray | None:
    ys, xs = np.nonzero(a[..., 3] > 0)
    return np.array([xs.mean(), ys.mean()]) if len(xs) else None


def heads(sheet: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """The two painted heads of one picture: black hair first. Each pixel goes to the nearer hair."""
    solid = sheet[..., 3] > 0
    r, g, b = (sheet[..., i].astype(int) for i in range(3))
    blond = nd.binary_opening(solid & (g > r * 0.72) & (g < r * 0.92) & (b < g * 0.72) & (r > 90) & (r < 215), iterations=3)
    black = nd.binary_opening(solid & (np.maximum(np.maximum(r, g), b) < 70), iterations=4)

    def centre(m: np.ndarray) -> np.ndarray:
        lab, n = nd.label(m)
        big = max(range(1, n + 1), key=lambda i: (lab == i).sum())
        return np.array(nd.center_of_mass(lab == big))

    yy, xx = np.mgrid[0:sheet.shape[0], 0:sheet.shape[1]]
    da = np.hypot(yy - centre(black)[0], xx - centre(black)[1])
    db = np.hypot(yy - centre(blond)[0], xx - centre(blond)[1])
    out = []
    for keep, d in ((da <= db, da), (db < da, db)):
        m = sheet.copy()
        m[..., 3] = np.where(solid & keep & (d < 80), sheet[..., 3], 0)
        out.append(m)
    return out[0], out[1]


def neck_of(body: np.ndarray, head: np.ndarray) -> np.ndarray:
    """Where this head meets this body."""
    both = (body[..., 3] > 0) & (head[..., 3] > 0)
    c = mass(head)
    if both.sum() > 30:
        ys, xs = np.nonzero(both)
        return np.array([xs.mean(), ys.mean()])
    ys, xs = np.nonzero(body[..., 3] > 0)
    i = np.argmin((xs - c[0]) ** 2 + (ys - c[1]) ** 2)
    return np.array([xs[i], ys[i]], float)


def find(src: np.ndarray, dst: np.ndarray, at: np.ndarray, scales: tuple[float, ...]) -> np.ndarray:
    """Where the patch of src around `at` is in dst."""
    def flat(a: np.ndarray) -> np.ndarray:
        rgb = a[..., :3].copy()
        rgb[a[..., 3] == 0] = 0
        return cv2.copyMakeBorder(rgb, 200, 200, 200, 200, cv2.BORDER_CONSTANT)

    s, d = flat(src), flat(dst)
    x, y = (at + 200).astype(int)
    t = s[y - 45:y + 45, x - 45:x + 45]
    best = None
    for sc in scales:
        u = cv2.resize(t, None, fx=sc, fy=sc)
        left, top = max(0, x - 140), max(0, y - 190)
        r = cv2.matchTemplate(d[top:y + 190, left:x + 140], u, cv2.TM_CCOEFF_NORMED)
        yy, xx = np.mgrid[0:r.shape[0], 0:r.shape[1]]
        px, py = xx + left + u.shape[1] / 2, yy + top + u.shape[0] / 2
        r = r - np.hypot(px - x, py - y) * 0.0012  # nearer wins ties, so a knee is not taken for a neck
        i = np.unravel_index(r.argmax(), r.shape)
        if best is None or r[i] > best[0]:
            best = (r[i], np.array([px[i], py[i]]) - 200)
    return best[1]


def regions(c: np.ndarray, role: str) -> np.ndarray:
    """What gets which of the wrestler's colours."""
    solid = c[..., 3] > 0
    r, g, b = (c[..., i].astype(int) for i in range(3))
    out = np.where(solid, SKIN, 0)
    if role == 'b':
        trunks = solid & (b > r * 1.15) & (b > 60)
        boots = solid & (np.maximum(np.maximum(r, g), b) < 95) & (abs(r - g) < 28)
    else:
        trunks = solid & (r > 70) & (g < r * 0.36) & (b < r * 0.45)
        boots = solid & (np.minimum(np.minimum(r, g), b) > 105) & (abs(r - b) < 40)
    boots = nd.binary_opening(boots)
    lab, n = nd.label(boots)
    size = nd.sum(boots, lab, range(1, n + 1)) if n else []
    for i, s in enumerate(size, 1):
        if s > 700:
            out[lab == i] = BOOTS
    near_boots = nd.binary_dilation(out == BOOTS, iterations=22)
    for i, s in enumerate(size, 1):  # a small white patch away from the boots is wrist tape; a fleck on a boot is boot
        if s <= 700:
            patch = lab == i
            out[patch] = BOOTS if (patch & near_boots).any() else TAPE if s > 150 else SKIN
    if role == 'b':  # white wrist tape
        out[solid & (np.minimum(np.minimum(r, g), b) > 150) & (abs(r - b) < 40)] = TAPE
    # thin red or blue lines are the drawing's outline, not cloth; small gaps inside the cloth are
    cloth = nd.binary_opening(trunks, iterations=3)
    cloth = nd.binary_closing(cloth, iterations=4) & solid & (np.maximum(np.maximum(r, g), b) >= 45)
    out[cloth & ~np.isin(out, (BOOTS, TAPE))] = TRUNKS
    out[solid & (np.maximum(np.maximum(r, g), b) < 45) & (out == SKIN)] = PAINTED
    return out.astype(np.uint8)


for move, cfg in MOVES.items():
    SF = lambda n, b: n + ('' if b == 'average' else '_' + b)
    A = {b: cells(load(SF(f'pair_{move}_a', b))) for b in BUILDS}
    B = {b: cells(load(SF(f'pair_{move}_b', b))) for b in BUILDS}
    F = {b: cells(load(SF(f'pair_{move}_a_front', b))) for b in BUILDS}
    H = [heads(c) for c in cells(load(f'pair_{move}_heads'))]
    shrunk = cfg['shrunk']
    FA = {b: small_by(A[b]) if shrunk else 1.0 for b in BUILDS}
    FB = {b: small_by(B[b]) if shrunk else 1.0 for b in BUILDS}
    # bring every build's last picture down to the size the average one was painted
    for b in BUILDS:
        A[b][7] = resize_about(A[b][7], FA[b] / FA['average'])
        F[b][7] = resize_about(F[b][7], FA[b] / FA['average'])
        B[b][7] = resize_about(B[b][7], FB[b] / FB['average'])

    if not shrunk:
        grow = max(1.0, (area(B['average'][3]) / area(B['average'][7])) ** 0.5)
        for b in BUILDS:
            B[b][7] = resize_about(B[b][7], grow)
        hb = resize_about(H[7][1], grow)
        H[7] = (H[7][0], hb)

    NA = [neck_of(A['average'][k], H[k][0]) for k in range(8)]
    NBk = [neck_of(B['average'][k], H[k][1]) for k in range(8)]
    SCALES = {'lean': (0.9, 1.0), 'heavyweight': (1.0, 1.1), 'giant': (1.1, 1.2, 1.3, 1.4)}
    zero = np.zeros(2)


    def shift(sheets: dict, necks: list, b: str, k: int) -> np.ndarray:
        return zero if b == 'average' else find(sheets['average'][k], sheets[b][k], necks[k], SCALES[b]) - necks[k]


    def grip(b: str, k: int) -> np.ndarray:
        m = mass(F[b][k])
        return m if m is not None else mass(A[b][k])


    shift_a = {b: [shift(A, NA, b, k) for k in range(8)] for b in BUILDS}
    shift_b = {b: [shift(B, NBk, b, k) for k in range(8)] for b in BUILDS}
    if move == 'suplex':
        shift_b['giant'] = [np.array([(NG[k][i] - NB[k][i]) * 2 for i in (0, 1)]) for k in range(7)] + [shift_b['giant'][7]]
    if move == 'suplex':
        for b in BUILDS:  # lying flat, his head is by his hands
            shift_a[b][7] = grip(b, 7) - grip('average', 7)

    OUT.mkdir(exist_ok=True)
    for b in BUILDS:
        for role, sheets in (('a', A), ('b', B), ('front', F)):
            art = Image.new('RGBA', (1536, 1024))
            mask = Image.new('L', (1536, 1024))
            for k, c in enumerate(sheets[b]):
                at = ((k % 4) * 384, (k // 4) * 512)
                art.paste(Image.fromarray(c).resize((384, 512), Image.LANCZOS), at)
                mask.paste(Image.fromarray(regions(c, 'b' if role == 'b' else 'a')).resize((384, 512), Image.NEAREST), at)
            art.save(OUT / f'{move}_{role}_{b}.webp', lossless=True)
            mask.save(OUT / f'{move}_{role}_{b}_mask.png', optimize=True)

    xy = lambda v: [int(round(float(v[0]))), int(round(float(v[1])))]
    data = {
        'small': round(FA['average'], 3),
        # how tall the average man stands on these sheets, to match the game's wrestlers
        'standing': int(np.ptp(np.nonzero(A['average'][0][..., 3])[0]) * 1.1),
        'pairs': {},
    }
    for a in BUILDS:
        for b in BUILDS:
            frames = []
            for k in range(8):
                by = grip(a, k) - grip('average', k) + (np.array(NUDGE[k]) if b == 'giant' and move == 'suplex' else 0)
                # fixes from looking at the game (cell pixels). Lying flat, the two are slid apart
                if k == 7 and move == 'suplex':
                    by = by + np.array((150 if (a, b) == ("lean", "giant") else 75, 0))
                if move == 'suplex' and (a, b) == ('lean', 'giant') and k == 5:
                    by = by + np.array((-30, 130))
                if move == 'suplex' and (a, b) == ('giant', 'lean') and k < 2:
                    by = by + np.array((0, (150, 110)[k]))
                floor = int(np.nonzero(A[a][k][..., 3])[0].max())
                apart = np.array((60, -20)) if move == 'suplex' and k == 3 and a != 'lean' and b in ('average', 'heavyweight') else 0
                frames.append({'b': xy(by), 'headA': xy(mass(H[k][0]) + shift_a[a][k]), 'headB': xy(mass(H[k][1]) + shift_b[b][k] + by + apart), 'floor': floor})
            data['pairs'][f'{a}_{b}'] = frames
    # where the man doing it stands in each picture: the middle of what touches the mat
    def planted(k: int) -> int:
        ys, xs = np.nonzero(A['average'][k][..., 3])
        return int(xs[ys > ys.max() - 40].mean())


    data['planted'] = cfg.get('planted') or [planted(k) for k in range(8)]
    for key in ('at', 'headsA', 'headsB', 'mirrored', 'headOver', 'end'):
        data[key] = cfg[key]
    (ROOT / f"src/data/moves/{cfg['out']}.json").write_text(json.dumps(data, separators=(',', ':')) + '\n')
    print(move, 'standing', data['standing'], 'small', data['small'])
