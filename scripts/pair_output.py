"""What every builder of pair art writes: colour regions, one packed file per move and build, and the index.

Used by scripts/build-pairs.py (the painted sheets). Moves listed in scripts/blender-pairs.json are made from
Blender instead: build-pairs.py leaves them alone and the index keeps their entries.
"""
from __future__ import annotations

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'assets/sprites/pairs'
DATA = ROOT / 'src/data/moves/pairs'
REGISTRY = ROOT / 'scripts/blender-pairs.json'
BUILDS = ['lean', 'average', 'heavyweight', 'giant']
SKIN, TRUNKS, BOOTS, TAPE, PAINTED = 40, 120, 160, 200, 240
ENTRY = re.compile(r"^  (\w+): \{ art: '(\w+)', data: \1 \},$", re.M)


def regions(c: np.ndarray, role: str) -> np.ndarray:
    """What gets which of the wrestler's colours."""
    import numpy as np
    from scipy import ndimage as nd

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


def pack(art: str, b: str, out: Path = OUT) -> None:
    """One file per move and build: 4 bytes of header length, a JSON list of [name, size], then the pictures."""
    names = [f'{art}_{role}_{b}{end}' for role in ('a', 'b', 'front') for end in ('.webp', '_mask.png')]
    blobs = [(out / n).read_bytes() for n in names]
    head = json.dumps([[n, len(x)] for n, x in zip(names, blobs)]).encode()
    (out / f'{art}_{b}.bin').write_bytes(len(head).to_bytes(4, 'little') + head + b''.join(blobs))
    for n in names:
        (out / n).unlink()


def registered() -> list[str]:
    """The move ids made from Blender."""
    ids = json.loads(REGISTRY.read_text())
    twice = sorted({i for i in ids if ids.count(i) > 1})
    if twice:
        raise ValueError(f'listed twice in {REGISTRY.name}: {", ".join(twice)}')
    return ids


def write_index(built: list[tuple[str, str]], keep: list[str], data: Path = DATA, out: Path = OUT) -> None:
    """index.ts from the (move id, art name) entries just built, plus the old entries of the ids in `keep`."""
    entries: dict[str, str] = {}
    for i, art in built:
        if i in entries:
            raise ValueError(f'two builds write the move id {i}')
        entries[i] = art
    index = data / 'index.ts'
    old = dict(ENTRY.findall(index.read_text())) if index.exists() else {}
    for i in keep:
        if i in entries:
            continue
        if i not in old:
            raise ValueError(f'{i} is registered but has no entry in index.ts')
        entries[i] = old[i]
    for i, art in entries.items():
        missing = [p.name for p in (data / f'{i}.json', *(out / f'{art}_{b}.bin' for b in BUILDS)) if not p.exists()]
        if missing:
            raise ValueError(f'{i} is missing {", ".join(missing)}')
    ids = sorted(entries, key=lambda i: (i != 'snap_suplex', i))  # the first move made stays first
    lines = ['// written by scripts/build-pairs.py', *[f"import {i} from './{i}.json';" for i in ids], '',
             'export const PAIR_DATA = {', *[f"  {i}: {{ art: '{entries[i]}', data: {i} }}," for i in ids], '};', '']
    index.write_text('\n'.join(lines))
