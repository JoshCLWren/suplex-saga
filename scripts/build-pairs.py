# /// script
# dependencies = ["pillow", "numpy", "scipy", "opencv-python-headless"]
# ///
"""Cuts every two-man painted move into game layers.

Sheets not in assets/sprites/parts/ are read from the art branch. Writes
assets/sprites/pairs/<move>_{a,b,front}_{build}.webp with a region mask each, and
src/data/moves/pairs/<id>.json (plus index.ts): where every layer and head goes, for all sixteen pairings.
Positions are in "cell" pixels of the painted sheets (768x1024 a cell, eight cells).
"""
import io
import json
import re
import subprocess
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageChops, ImageFilter
from scipy import ndimage as nd

ROOT = Path(__file__).resolve().parent.parent
PARTS = ROOT / 'assets/sprites/parts'
OUT = ROOT / 'assets/sprites/pairs'
BUILDS = ['lean', 'average', 'heavyweight', 'giant']
ART = 'art/two-man-suplex-test'
DATA = ROOT / 'src/data/moves/pairs'
SKIN, TRUNKS, BOOTS, TAPE, PAINTED = 40, 120, 160, 200, 240
MOVES = {
    # at: move time each picture comes up. headsA/B: degrees clockwise, 1 = he looks left.
    'suplex': {
        'id': 'snap_suplex', 'out': 'suplexPair',
        'at': [220, 460, 680, 860, 1060, 1260, 1400, 1650],
        'planted': [250, 268, 304, 322, 396, 598, None, None],
        'mirrored': [6, 7], 'end': -0.8,
    },
    'body_slam': {
        'id': 'body_slam', 'out': 'bodySlamPair',
        'at': [200, 420, 640, 860, 1100, 1300, 1480, 1900],
        'mirrored': [], 'end': 0.4,
    },
}


def load(name: str) -> Image.Image:
    path = PARTS / f'{name}.png'
    if not path.exists():
        path = PARTS / f'{name}.webp'
    if not path.exists():
        path = io.BytesIO(subprocess.check_output(['git', '-C', str(ROOT), 'show', f'{ART}:assets/sprites/parts/{name}.webp']))
    im = Image.open(path).convert('RGB')
    if im.size != (3072, 2048):
        im = im.resize((3072, 2048), Image.LANCZOS)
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


def heads(sheet: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """The two painted heads of one picture: black hair first. Each pixel goes to the nearer hair."""
    solid = sheet[..., 3] > 0
    r, g, b = (sheet[..., i].astype(int) for i in range(3))
    blond = nd.binary_opening(solid & (g > r * 0.72) & (g < r * 0.92) & (b < g * 0.72) & (r > 90) & (r < 215), iterations=3)
    black = nd.binary_opening(solid & (np.maximum(np.maximum(r, g), b) < 70), iterations=4)

    def centre(m: np.ndarray) -> np.ndarray | None:
        lab, n = nd.label(m)
        if not n:
            return None
        big = max(range(1, n + 1), key=lambda i: (lab == i).sum())
        return np.array(nd.center_of_mass(lab == big))

    yy, xx = np.mgrid[0:sheet.shape[0], 0:sheet.shape[1]]
    cs = [centre(black), centre(blond)]
    da, db = (np.hypot(yy - c[0], xx - c[1]) if c is not None else np.full(solid.shape, 1e9) for c in cs)
    out = []
    for keep, d in ((da <= db, da), (db < da, db)):
        m = sheet.copy()
        m[..., 3] = np.where(solid & keep & (d < 80), sheet[..., 3], 0)
        # A fragment of the other man's jaw can survive the colour split in the preview.
        count, labels, stats, _ = cv2.connectedComponentsWithStats(m[..., 3])
        if count > 1:
            m[labels != 1 + stats[1:, cv2.CC_STAT_AREA].argmax(), 3] = 0
        out.append(m)
    return out[0], out[1]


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


def clean_front(arm, body, ref):
    """Reject copied suplex gestures and isolated parts which have no supporting shoulder."""
    drawn = arm[..., 3] > 0
    source = ref[..., 3] > 0
    near = cv2.dilate((body[..., 3] > 0).astype(np.uint8), np.ones((21, 21), np.uint8)) > 0
    count, labels, stats, _ = cv2.connectedComponentsWithStats(drawn.astype(np.uint8))
    for i in range(1, count):
        part = labels == i
        size = stats[i, cv2.CC_STAT_AREA]
        supported = (part & near).sum() / size
        copied = (part & source).sum() / size > .80
        if size < 140 or supported < (.78 if copied else .20):
            arm[part, 3] = 0


def settings(move: str) -> dict:
    cfg = dict(MOVES.get(move) or {'at': [200, 420, 640, 860, 1100, 1300, 1480, 1900], 'mirrored': [], 'end': 0.4})
    cfg.setdefault('id', move)
    return cfg


def all_moves() -> list[str]:
    names = subprocess.check_output(['git', '-C', str(ROOT), 'ls-tree', '--name-only', ART, 'assets/sprites/parts/'], text=True)
    # Discover moves by their body sheets so a painted head sheet is never required.
    names += '\n' + '\n'.join(str(p) for p in PARTS.glob('pair_*_a.webp'))
    moves = set(re.findall(r'/pair_(\w+)_a\.webp', names))
    return ['suplex', *sorted(n for n in moves if n != 'suplex' and not re.search(r'_v\d|_test$', n))]


def layers(move):
    cv2.setNumThreads(1)
    cv2.ocl.setUseOpenCL(False)
    SF = lambda n, b: n + ('' if b == 'average' else '_' + b)
    A = {b: cells(load(SF(f'pair_{move}_a', b))) for b in BUILDS}
    B = {b: cells(load(SF(f'pair_{move}_b', b))) for b in BUILDS}
    F = {b: cells(load(SF(f'pair_{move}_a_front', b))) for b in BUILDS}
    # Keep picture eight at its painted scale. Growing B alone clips his legs and moves
    # him away from A. The renderer already supports scaling the entire last picture.
    if move != 'suplex':
        for b in BUILDS:
            ref = cells(load(SF('pair_suplex_a_front', b)))
            for k in range(8):
                clean_front(F[b][k], A[b][k], ref[k])
    return A, B, F


def save_layers(move, A, B, F):
    OUT.mkdir(exist_ok=True)
    for b in BUILDS:
        for role, sheets in (('a', A), ('b', B), ('front', F)):
            art = Image.new('RGBA', (1536, 1024))
            mask = Image.new('L', (1536, 1024))
            for k, c in enumerate(sheets[b]):
                at = ((k % 4) * 384, (k // 4) * 512)
                art.paste(Image.fromarray(c).resize((384, 512), Image.LANCZOS), at)
                mask.paste(Image.fromarray(regions(c, 'b' if role == 'b' else 'a')).resize((384, 512), Image.NEAREST), at)
            art.save(OUT / f'{move}_{role}_{b}.webp', quality=88, alpha_quality=100, method=4)
            mask.save(OUT / f'{move}_{role}_{b}_mask.png', optimize=True)


def neck(c, role):
    """The cut neck is a flat russet ellipse on the shoulder line."""
    rgb = c[::2, ::2, :3].astype(np.float32)
    solid = (c[::2, ::2, 3] > 100).astype(np.uint8)
    target = (163, 71, 46) if role == 'a' else (202, 107, 72)
    r,g,b = rgb.transpose(2,0,1)
    cloth = ((b > r * 1.2) & (b > 60) if role == 'b' else (r > 70) & (g < r * .36) & (b < r * .45)) & (solid > 0)
    cloth = cv2.morphologyEx(cloth.astype(np.uint8),cv2.MORPH_CLOSE,np.ones((7,7),np.uint8))
    waist = cv2.distanceTransform(cloth,cv2.DIST_L2,5)**5
    y, x = np.ogrid[:solid.shape[0], :solid.shape[1]]
    def centre(mask):
        w = mask / max(1,mask.sum())
        return (x*w).sum(),(y*w).sum()
    hip = centre(waist)
    skin = (g > 35) & (r > b*1.35) & (g > r*.36) & (solid > 0)
    skin = cv2.morphologyEx(skin.astype(np.uint8),cv2.MORPH_CLOSE,np.ones((12,12),np.uint8))
    core = cv2.distanceTransform(skin.astype(np.uint8),cv2.DIST_L2,5)
    off = np.hypot(x - hip[0],y - hip[1])
    # Use the broadest upper-body pixels from each side of the waist.
    tx,ty = np.unravel_index((core * (1 - np.clip(off - 100,0,80)*.006)).argmax(),core.shape)[::-1]
    shoulder = (core**4) * (np.hypot(x - tx,y - ty) < 90) * np.minimum(off/80,1)
    tx,ty = centre(shoulder)
    expected_distance = np.clip(core.max() * 2.65,58,117)
    theta = np.arctan2(ty-hip[1],tx-hip[0])
    ex,ey = hip[0] + np.cos(theta)*expected_distance, hip[1]+np.sin(theta)*expected_distance
    if np.hypot(tx-hip[0],ty-hip[1]) < 21: ex,ey=tx,ty
    guide = np.hypot(x-ex,y-ey)
    diff = np.minimum.reduce([np.linalg.norm(rgb - np.float32(t),axis=2) for t in (target,(210,119,79),(232,154,108),(182,89,59),(153,66,45))])
    depth = cv2.distanceTransform(solid, cv2.DIST_L2, 5)
    def flat():
        mean=cv2.blur(r,(15,15))
        sigma=np.sqrt(np.maximum(cv2.blur(r*r,(15,15)) - mean*mean,0))
        return sigma
    sigma=flat()
    candidate = (diff < 21).astype(np.uint8) * solid
    d = cv2.distanceTransform(candidate, cv2.DIST_L2, 5)
    score = np.minimum(11,d) - .06*diff - np.minimum(10,sigma*.48) - .20 * abs(depth - 10) - .085 * guide
    score -= np.maximum(0,80-off)*.09
    score -= np.maximum(0,np.hypot(x-tx,y-ty)-65)*.07
    iy, ix = np.unravel_index(score.argmax(), score.shape)
    y, x = np.ogrid[:score.shape[0], :score.shape[1]]
    near = (x - ix)**2 + (y - iy)**2 < 17**2
    weights = d * near
    if weights.sum():
        ix, iy = [(p * weights).sum() / weights.sum() for p in (x, y)]
    r = np.hypot(x - ix, y - iy)
    weights = np.maximum(depth - 6, 0)**2 * np.exp(-((r - 43) / 28)**2)
    angle = np.degrees(np.arctan2(((ix - x) * weights).sum(), ((y - iy) * weights).sum()))
    return np.array([ix, iy]) * 2, int(round(angle)), round(float(score.max()), 1)


# Manual fallbacks for flat shading, hidden necks, and false positives on knees and elbows.
# Role and one-based frame to neck x, y in body pixels and outward rotation.
REVIEWED = {
    'anchor_armbar': {'b1': [255, 860, -90]},
    'anvil_press_slam': {'b6': [575, 215, 90]},
    'apex_cutter': {'b1': [495, 425, -25], 'a4': [200, 430, -20], 'b4': [375, 495, -60], 'b5': [455, 580, -105]},
    'avalanche_driver': {'a3': [285, 410, -10], 'a5': [340, 415, -10], 'a6': [240, 560, -10], 'b3': [305, 400, -40]},
    'backdrop_driver': {'a3': [185, 400, -15], 'a4': [160, 430, -20], 'a5': [225, 460, -20], 'a6': [305, 540, -40], 'b1': [265, 405, -25]},
    'belly_to_belly': {'a3': [210, 425, -20], 'a4': [205, 460, -10], 'a5': [510, 400, 45], 'a6': [500, 435, 45], 'a7': [535, 895, 90], 'b5': [510, 390, 75]},
    'blaze_powerbomb': {'a3': [185, 405, -15], 'a4': [235, 395, 0], 'a5': [380, 385, 0], 'b5': [350, 160, 0], 'b8': [425, 915, -130]},
    'body_slam': {'a3': [185, 410, -20], 'a4': [295, 370, 0], 'b3': [305, 400, -40], 'b4': [230, 430, -60]},
    'camel_clutch': {'a3': [360, 505, -20], 'a6': [245, 520, -20], 'a7': [240, 520, -25]},
    'crown_breaker': {'a7': [185, 670, -10], 'a8': [205, 695, -10], 'b6': [270, 560, -45]},
    'cyclone_suplex': {'a3': [185, 400, -20], 'a4': [270, 400, 0], 'a6': [305, 535, -30], 'b3': [295, 395, -50], 'b4': [320, 505, 160]},
    'ddt_spike': {'a1': [300, 420, 15], 'b3': [360, 405, -40], 'b5': [260, 425, -70], 'b6': [520, 830, -160], 'b7': [450, 930, -150]},
    'eclipse_lock': {'a3': [205, 420, 10], 'a4': [125, 805, -80], 'a6': [195, 835, -75], 'b8': [355, 730, -75]},
    'exploder_suplex': {'a4': [195, 430, -10], 'a5': [390, 415, 15], 'a6': [345, 505, -25], 'b3': [340, 340, -30], 'b4': [235, 315, -45], 'b5': [160, 330, -70]},
    'fisherman_buster': {'a3': [185, 405, -20], 'a4': [160, 430, -20], 'a6': [310, 530, -10], 'b4': [250, 350, -45], 'b5': [455, 505, -165], 'b6': [370, 685, 165], 'b7': [425, 830, -165]},
    'flying_shoulder_block': {'b5': [630, 455, 0], 'b7': [685, 905, 150]},
    'foundry_buster': {'a2': [300, 465, 25], 'a3': [185, 410, -20], 'a4': [270, 415, 0], 'a7': [570, 835, 140]},
    'german_suplex': {'a4': [155, 430, -20], 'a6': [305, 540, -25]},
    'gravity_bomb': {'a5': [170, 400, -20], 'b3': [305, 400, -45]},
    'grindstone_leglock': {'a7': [100, 705, -25], 'b3': [635, 875, 90], 'b4': [615, 865, 90], 'b5': [625, 860, 90]},
    'gutwrench_throw': {'a5': [245, 430, -20], 'a6': [270, 415, 0], 'b5': [650, 435, 145], 'b6': [660, 740, 90]},
    'hyper_dragon': {'a4': [155, 425, -20], 'a5': [205, 475, -20], 'a6': [330, 565, -30], 'b2': [400, 430, -10], 'b3': [330, 385, -10], 'b4': [270, 345, -15], 'b5': [240, 405, -60]},
    'irish_whip_clothesline': {'a7': [245, 455, -10], 'b6': [370, 465, -20]},
    'iron_coffin': {'a3': [240, 415, -10], 'a4': [235, 415, -10], 'b7': [432, 810, -170]},
    'iron_spinebuster': {'a1': [245, 425, 25], 'a2': [405, 545, 40], 'a3': [220, 400, -5], 'a4': [200, 415, -10], 'a5': [300, 420, -10], 'a6': [310, 545, -30], 'b5': [245, 290, -30], 'b8': [425, 920, -90]},
    'ironjaw_boston_crab': {'a3': [400, 415, 20], 'a4': [340, 415, 15], 'a5': [250, 430, 15], 'b3': [245, 900, -90]},
    'keystone_ankle_lock': {'a3': [255, 400, 15], 'a4': [155, 425, -20], 'a5': [155, 400, 5], 'a6': [105, 655, -20]},
    'meteor_powerbomb': {'a3': [185, 400, -15], 'a4': [300, 410, 0], 'a5': [330, 415, 0], 'b4': [265, 155, -30]},
    'midnight_sleeper': {'a3': [275, 380, 10], 'a4': [285, 385, 10], 'a5': [345, 380, 10]},
    'northern_lights': {'a4': [185, 425, -20], 'a5': [260, 450, -20], 'a6': [330, 520, -40], 'a7': [305, 890, -120], 'a8': [295, 905, -130], 'b2': [425, 420, -25], 'b3': [335, 460, -15]},
    'roll_up': {'a3': [185, 400, -15], 'a5': [145, 615, -20], 'a6': [150, 775, -25], 'a7': [165, 760, -25], 'b3': [315, 410, -5], 'b6': [345, 845, 150]},
    'running_lariat': {'a3': [315, 430, 10], 'a4': [310, 425, 10], 'b7': [650, 920, 130]},
    'shove_him_off': {'a2': [270, 440, 20], 'a3': [265, 440, 15], 'a4': [210, 435, 15], 'a6': [215, 465, 25], 'a7': [215, 465, 20], 'b5': [620, 430, 100], 'b7': [615, 945, 155]},
    'sidewalk_slam': {'b3': [310, 345, -25], 'b5': [230, 470, -90], 'b6': [200, 630, -90]},
    'solar_flare_slam': {'a3': [345, 370, 5], 'b2': [450, 375, -25], 'b3': [195, 360, -70], 'b4': [205, 375, -70], 'b5': [335, 345, -40], 'b6': [655, 655, 10]},
    'storm_dragon_suplex': {'a4': [155, 445, -15], 'a5': [310, 400, -10], 'a6': [390, 475, -15], 'a7': [325, 710, -60], 'a8': [195, 840, -120], 'b2': [430, 440, 15], 'b3': [385, 480, -15], 'b4': [265, 410, 20], 'b5': [450, 435, 155]},
    'superplex': {'a1': [270, 255, 20], 'a2': [335, 200, 20], 'a3': [305, 335, 10], 'a4': [165, 295, -20], 'a6': [315, 415, -25], 'b4': [285, 220, -20], 'b7': [450, 790, -135]},
    'suplex': {'a3': [185, 405, -10], 'a4': [155, 435, -20], 'a6': [305, 530, -30], 'b3': [305, 405, -40]},
    'tilt_a_whirl_slam': {'a3': [215, 410, 0], 'a5': [330, 400, 0], 'b6': [340, 620, -60]},
    'titan_pile_slam': {'a4': [270, 390, -10], 'b4': [385, 590, 170]},
    'tornado_neckbreaker': {'b7': [365, 950, -130]},
    'undertow_crossface': {'a3': [140, 745, -80], 'a5': [165, 545, -20], 'a6': [120, 735, -85], 'a7': [115, 735, -85], 'b2': [190, 830, -75]},
    'volt_hurricanrana': {'a4': [170, 285, -25], 'b7': [540, 860, 90], 'b8': [460, 870, 95]},
    'vortex_clutch': {'a2': [350, 330, 0], 'a5': [175, 570, -85], 'a6': [180, 570, -85], 'a7': [180, 570, -85], 'b2': [335, 360, -10], 'b5': [175, 530, -105], 'b6': [170, 540, -105]},
}


def describe(move, A, B, F):
    cfg = settings(move)
    # The game stretches the entire recovery cell, never just B inside the crop.
    small = min(small_by(A['average']), small_by(B['average']))
    small = min(2.0, small) if small > 1.28 else 1.0
    cfg['headOver'] = list(range(8))
    data = {
        'small': round(small, 3),
        'standing': int(np.ptp(np.nonzero(A['average'][0][..., 3])[0]) * 1.1),
        'pairs': {},
    }
    heads = {}
    scales = {'lean': (.9, 1.), 'heavyweight': (1., 1.1), 'giant': (1.1, 1.2, 1.3, 1.4)}
    for role, bodies in (('a', A), ('b', B)):
        angles = []
        for k, body in enumerate(bodies['average']):
            point, angle, _ = neck(body, role)
            hint = REVIEWED.get(move, {}).get(role + str(k + 1))
            if hint:
                point, angle = np.array(hint[:2], dtype=float), hint[2]
            if abs(angle) < 55:
                angle = round(angle * .65)
            # A sideways man faces up, not into the mat.
            left = role == 'b' if abs(angle) < 65 or abs(angle) > 125 else angle > 0
            angles.append([angle, 1] if left else [angle])
            unit = np.array([np.sin(np.radians(angle)), -np.cos(np.radians(angle))])
            for build in BUILDS:
                pos = point
                if build != 'average':
                    pos = find(body, bodies[build][k], point, scales[build])
                distance = (34 if build == 'giant' else 28) / (small if k == 7 else 1)
                heads[role, build, k] = pos + unit * distance
        cfg['heads' + role.upper()] = angles

    def bottom(frame):
        return int(np.nonzero(frame[..., 3])[0].max())

    def xy(v):
        return np.rint(v).astype(int).tolist()

    mat = max(bottom(frame) for bodies in (A, B) for frame in bodies["average"])
    for a in BUILDS:
        for b in BUILDS:
            frames = []
            for k in range(8):
                ha = heads['a', a, k]
                hb = heads['b', b, k]
                by = (ha - heads['a', 'average', k]) - (hb - heads['b', 'average', k])
                # Give both heads room when the painted bodies share a neck.
                delta = hb + by - ha
                gap = np.linalg.norm(delta)
                required = (108 if 'giant' in (a, b) else 94) / (small if k == 7 else 1)
                if gap < required:
                    by += (required - gap) * (delta / gap if gap else np.array([1., 0.]))
                # A flying attacker cannot set the mat line. Use both men's feet, including B's shift.
                floor = max(mat, bottom(A[a][k]), bottom(B[b][k]) + round(float(by[1])))
                frames.append({'b': xy(by), 'headA': xy(ha), 'headB': xy(hb + by), 'floor': floor})
            data['pairs'][f'{a}_{b}'] = frames
    # where the man doing it stands in each picture: the middle of what touches the mat
    def planted(k: int) -> int:
        ys, xs = np.nonzero(A['average'][k][..., 3])
        return int(xs[ys > ys.max() - 40].mean())


    data['planted'] = cfg.get('planted') or [planted(k) for k in range(8)]
    for key in ('at', 'headsA', 'headsB', 'mirrored', 'headOver', 'end'):
        data[key] = cfg[key]
    (DATA / f"{cfg['id']}.json").write_text(json.dumps(data, separators=(',', ':')) + '\n')
    # A held picture would repeat both body layers from an adjacent frame.
    held = [k + 1 for k in range(1, 8) if all(
        np.array_equal(layer['average'][k], layer['average'][k - 1]) for layer in (A, B))]
    return f"{cfg['id']} held {held}"


def build(move: str) -> str:
    a, b, front = layers(move)
    save_layers(move, a, b, front)
    return describe(move, a, b, front)


def pack(art: str, b: str) -> None:
    """One file per move and build: 4 bytes of header length, a JSON list of [name, size], then the pictures."""
    names = [f'{art}_{role}_{b}{end}' for role in ('a', 'b', 'front') for end in ('.webp', '_mask.png')]
    blobs = [(OUT / n).read_bytes() for n in names]
    head = json.dumps([[n, len(x)] for n, x in zip(names, blobs)]).encode()
    (OUT / f'{art}_{b}.bin').write_bytes(len(head).to_bytes(4, 'little') + head + b''.join(blobs))
    for n in names:
        (OUT / n).unlink()


def main() -> None:
    OUT.mkdir(exist_ok=True)
    DATA.mkdir(exist_ok=True)
    moves = all_moves()
    with ProcessPoolExecutor(6) as pool:
        for line in pool.map(build, moves):
            print(line, flush=True)
    for m in moves:
        for b in BUILDS:
            pack(m, b)
    ids = [settings(m)['id'] for m in moves]
    art = {settings(m)['id']: m for m in moves}
    lines = ['// written by scripts/build-pairs.py', *[f"import {i} from './{i}.json';" for i in ids], '',
             'export const PAIR_DATA = {', *[f"  {i}: {{ art: '{art[i]}', data: {i} }}," for i in ids], '};', '']
    (DATA / 'index.ts').write_text('\n'.join(lines))


if __name__ == '__main__':
    main()
