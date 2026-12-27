"""Where a 3D-made move's pictures go in the game's pair format (#273, #275; plan: #273 comment, sections 4-5).

Pure Python, so the CI tests run it without Blender or numpy. Input: keyposes.py's keys.json and, per key, the
box around each man in its renders (export pixels). Output: the fields of src/data/moves/pairs/<id>.json that
come from geometry, for the average man against the average man; the other builds come later (#275).

A cell is one picture of the pair sheets: 768 x 1024 pixels (the game halves it). The mat is the line y = FLOOR.
Every picture is drawn at the size of the first one, where man A stands STANDING tall. A picture too big for its
cell (two men lying end to end, a man held upside down) is drawn smaller about A's planted point and its entry
in `small` says by how much, so the game scales it back up (pairScale in src/systems/pairArt.ts).
"""

CELL_W, CELL_H = 768, 1024
FLOOR = 973  # the mat line in a cell, as the painted pairs have it
STANDING = 651  # feet to crown of a standing average man, in cell pixels (snap_suplex.json)
MARGIN = 24
LEAD_MS = 220  # the move's first picture comes up this long after it starts, as the painted pairs do
# The Head bone is short: on the standing body its tip is 6 px above its base and the crown 20 px (render at scale
# 1). The middle of the skull, where the game centres a head, is HEAD_K bone lengths along it from the base.
HEAD_K = 1.6

Box = list[float]  # x0, y0, x1, y1 in export pixels


def union(boxes: dict[str, Box]) -> Box:
    return [min(b[0] for b in boxes.values()), min(b[1] for b in boxes.values()),
            max(b[2] for b in boxes.values()), max(b[3] for b in boxes.values())]


def scale(keys: dict, boxes: list[dict[str, Box]]) -> float:
    """Cell pixels per export pixel: man A, standing in the first key, is STANDING tall from the mat to his crown."""
    tall = keys['keys'][0]['men']['A']['mat'][1] - boxes[0]['A'][1]
    if tall <= 0:
        raise ValueError('the first key must have man A standing')
    return STANDING / tall


def place(key: dict, box: Box, s: float) -> dict:
    """This picture's transform: the mat under A on the mat line, the men centred, shrunk only if they don't fit."""
    mat_y = key['men']['A']['mat'][1]
    need = [(box[2] - box[0]) * s / (CELL_W - 2 * MARGIN), (mat_y - box[1]) * s / (FLOOR - MARGIN)]
    if box[3] > mat_y:
        need.append((box[3] - mat_y) * s / (CELL_H - MARGIN - FLOOR))
    small = max(1.0, *need)
    sk = s / small
    return {'s': sk, 'tx': CELL_W / 2 - sk * (box[0] + box[2]) / 2, 'ty': FLOOR - sk * mat_y, 'small': small}


def head_centre(man: dict) -> list[float]:
    base, top = man['points']['head'], man['head']['top']
    return [base[0] + HEAD_K * (top[0] - base[0]), base[1] + HEAD_K * (top[1] - base[1])]


def cell(p: list[float], t: dict) -> list[int]:
    return [round(t['s'] * p[0] + t['tx']), round(t['s'] * p[1] + t['ty'])]


def head_entry(head: dict) -> list[int]:
    """[tilt] or [tilt, 1] as pairArt.ts draws a head: degrees clockwise, 1 when he looks left."""
    tilt = round(head['tilt'])
    tilt = (tilt + 180) % 360 - 180 if tilt != 180 else 180
    return [tilt, 1] if head['left'] else [tilt]


def pair_data(keys: dict, boxes: list[dict[str, Box]], end: float) -> dict:
    """The pair JSON for the average pairing, from the 3D scene alone."""
    if len(keys['keys']) != 8 or len(boxes) != 8:
        raise ValueError('a pair move has eight pictures')
    at = [LEAD_MS + k['ms'] for k in keys['keys']]
    if any(b <= a for a, b in zip(at, at[1:])):
        raise ValueError(f'key times must increase: {at}')
    s = scale(keys, boxes)
    ts = [place(k, union(b), s) for k, b in zip(keys['keys'], boxes)]
    frames = [{'b': [0, 0], 'headA': cell(head_centre(k['men']['A']), t),
               'headB': cell(head_centre(k['men']['B']), t), 'floor': FLOOR} for k, t in zip(keys['keys'], ts)]
    return {
        'small': [round(t['small'], 3) for t in ts],
        'standing': STANDING,
        'pairs': {'average_average': frames},
        'planted': [cell(k['men']['A']['mat'], t)[0] for k, t in zip(keys['keys'], ts)],
        'at': at,
        'headsA': [head_entry(k['men']['A']['head']) for k in keys['keys']],
        'headsB': [head_entry(k['men']['B']['head']) for k in keys['keys']],
        'mirrored': [],
        'headOver': [],
        'end': end,
    }


def transforms(keys: dict, boxes: list[dict[str, Box]]) -> list[dict]:
    """Each picture's transform, for drawing the paintings into their cells."""
    s = scale(keys, boxes)
    return [place(k, union(b), s) for k, b in zip(keys['keys'], boxes)]
