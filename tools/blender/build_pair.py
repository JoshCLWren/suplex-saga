# /// script
# requires-python = ">=3.11"
# dependencies = ["pillow", "numpy", "scipy"]
# ///
"""Compile an offline average/average snap-suplex pair-art preview (issues #273/#275).

Run: uv run tools/blender/build_pair.py KEYPOSES PAINTINGS OUTPUT
KEYPOSES is the exact keyposes.py directory; PAINTINGS contains matching solo
headless PNGs and registration.json (see docs/agents/build-painted-pair.md).
OUTPUT must not exist. No game assets, registry or move availability are edited.
"""

from __future__ import annotations

import argparse
import json
import math
import sys
import tempfile
from pathlib import Path

import pair_geometry as pg

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'scripts'))
import pair_output as writer  # noqa: E402

KEYS = [0, 11, 16, 19, 21, 24, 27, 35]
ART = 'snap_suplex_3d'
BUILD = 'average'
ROLES = ('a', 'b', 'front')
CELL = (pg.CELL_W, pg.CELL_H)
HALF = (CELL[0] // 2, CELL[1] // 2)
SHEET = (4 * HALF[0], 2 * HALF[1])


def names():
    return [f'{who}_k{k:03d}.png' for k in KEYS for who in ('A', 'B')]


def validate_inputs(keys, manifest):
    """Reject unmatched frame numbers and unreviewed, non-headless inputs."""
    if keys.get('move') != 'snap_suplex' or [k['frame'] for k in keys.get('keys', [])] != KEYS:
        raise ValueError(f'expected snap_suplex frames {KEYS}')
    if keys.get('fps') != 30 or keys.get('step') != 1:
        raise ValueError('expected 30 fps, step 1 keypose export')
    if [k['ms'] for k in keys['keys']] != [round(k * 1000 / 30) for k in KEYS]:
        raise ValueError('key times do not match the export frame numbers')
    if len(keys.get('size', [])) != 2 or not all(isinstance(n, int) and n > 0 for n in keys['size']):
        raise ValueError('invalid export image dimensions')
    portraits = manifest.get('paintings', {})
    if set(portraits) != set(names()):
        raise ValueError('registration must name exactly the sixteen solo paintings')
    for name, spec in portraits.items():
        if spec.get('reviewed') is not True or spec.get('headless') is not True:
            raise ValueError(f'{name}: headless status and alignment must be reviewed')
        pairs = spec.get('landmarks')
        if not isinstance(pairs, list) or (pairs and len(pairs) < 3):
            raise ValueError(f'{name}: supply at least three landmarks, or [] for reviewed identity')
        for pair in pairs:
            if len(pair) != 2 or any(len(point) != 2 or not all(
                    isinstance(v, (int, float)) and math.isfinite(v) for v in point) for point in pair):
                raise ValueError(f'{name}: invalid registration landmark')
    heads = manifest.get('headOver', [])
    if not isinstance(heads, list) or any(type(i) is not int or not 0 <= i < 8 for i in heads):
        raise ValueError('headOver must contain picture indices 0 through 7')
    if len(heads) != len(set(heads)):
        raise ValueError('duplicate headOver picture')
    if heads and manifest.get('headOverReviewed') is not True:
        raise ValueError('headOver override requires reviewed visibility')


def rgba(path, size=None):
    from PIL import Image
    im = Image.open(path).convert('RGBA')
    if size and im.size != size:
        raise ValueError(f'{path.name}: {im.size} != export {size}')
    return im


def dekey(im):
    """Remove the painter's flat magenta background, preserving other RGBA."""
    import numpy as np
    from PIL import Image
    c = np.array(im)
    r, g, b = (c[..., i].astype(int) for i in range(3))
    magenta = (r >= 210) & (b >= 210) & (g < 70) & (abs(r - b) < 55)
    c[magenta] = 0
    return Image.fromarray(c)


def transform(im, size, forward, resample):
    """Map the source to the output with one affine transform, preserving alpha."""
    import numpy as np
    from PIL import Image
    inverse = np.round(np.linalg.inv(forward), 12)
    return im.transform(size, Image.Transform.AFFINE, tuple(inverse[:2, :].ravel()),
                        resample=resample, fillcolor=0 if im.mode == 'L' else (0, 0, 0, 0))


def register(paint, reference, spec, name):
    """Fit one reviewed affine transform (source points -> export points)."""
    import numpy as np
    from PIL import Image
    from scipy.ndimage import binary_dilation

    paint = dekey(paint)
    pairs = spec['landmarks']
    if not pairs:
        if paint.size != reference.size:
            raise ValueError(f'{name}: identity registration requires export dimensions')
        matrix = np.eye(3)
        residual = 0.0
    else:
        p, q = np.asarray(pairs, dtype=float).transpose(1, 0, 2)
        for pts, size in ((p, paint.size), (q, reference.size)):
            if np.any(pts < 0) or np.any(pts >= np.asarray(size)):
                raise ValueError(f'{name}: registration point outside image')
        design = np.column_stack((p, np.ones(len(p))))
        fit, _, rank, _ = np.linalg.lstsq(design, q, rcond=None)
        residual = float(np.linalg.norm(design @ fit - q, axis=1).max())
        matrix = np.vstack((fit.T, [0, 0, 1]))
        singular = np.linalg.svd(matrix[:2, :2], compute_uv=False)
        if rank != 3 or np.linalg.det(matrix[:2, :2]) <= 0 or singular[-1] < 1e-5 or singular[0] / singular[-1] > 2:
            raise ValueError(f'{name}: singular, mirrored or excessively distorted registration')
        if residual > 8:
            raise ValueError(f'{name}: landmark residual {residual:.1f}px exceeds 8px')
    # Do not allow a paint crop to disappear outside the export during registration.
    bbox = paint.getbbox()
    if bbox is None:
        raise ValueError(f'{name}: painting has no body pixels')
    x0, y0, x1, y1 = bbox
    corners = matrix @ np.array([[x0, y0, 1], [x1, y0, 1], [x0, y1, 1], [x1, y1, 1]]).T
    if np.any(corners[:2].min(axis=1) < -2) or np.any(corners[:2].max(axis=1) > np.array(reference.size) + 2):
        raise ValueError(f'{name}: registered body would be clipped')
    result = transform(paint, reference.size, matrix, Image.Resampling.BICUBIC)
    solid = np.asarray(result)[..., 3] > 127
    ref = np.asarray(reference)[..., 3] > 127
    outside = solid & ~binary_dilation(ref, iterations=max(2, round(reference.height * .02)))
    ratio = int(solid.sum()) / max(1, int(ref.sum()))
    spill = int(outside.sum()) / max(1, int(solid.sum()))
    if not .45 <= ratio <= 1.25 or spill > .12:
        raise ValueError(f'{name}: registration does not match solo silhouette (area={ratio:.2f}, spill={spill:.2f})')
    return result, {'residual_px': round(residual, 3), 'area_ratio': round(ratio, 3), 'spill': round(spill, 3)}


def front_selection(a_ref, b_ref, ids):
    """The existing exact A-red/B-blue ID render determines foreground in overlap.

    For this average-only preview use the visible overlap, not inferred bone
    depth or a fabricated limb/other build. No B pixels are ever copied.
    """
    import numpy as np
    from PIL import Image
    a = np.asarray(a_ref)[..., 3] > 127
    b = np.asarray(b_ref)[..., 3] > 127
    c = np.asarray(ids)
    r, g, blue, alpha = (c[..., i].astype(int) for i in range(4))
    red = (alpha > 127) & (r > blue + 20) & (r > g + 20)
    blu = (alpha > 127) & (blue > r + 20) & (blue > g + 20)
    overlap = a & b
    for ref, owner, role in ((a, red, 'A'), (b, blu, 'B')):
        visible = ref & ~overlap
        if not visible.any() or int((visible & owner).sum()) < .90 * int(visible.sum()):
            raise ValueError(f'{role} ID pass does not match the solo silhouette')
    unknown = int((overlap & ~(red | blu)).sum())
    if unknown > max(12, .02 * int(overlap.sum())):
        raise ValueError('combined ID pass does not cover the solo overlap')
    return Image.fromarray((overlap & red).astype(np.uint8) * 255, 'L')


def cell_image(im, t, resample):
    import numpy as np
    matrix = np.array([[t['s'], 0, t['tx']], [0, t['s'], t['ty']], [0, 0, 1]])
    return transform(im, CELL, matrix, resample)


def reject_cell_clip(im, t, name):
    box = im.getbbox()
    if box is None:
        raise ValueError(f'{name}: empty registered painting')
    x0, y0, x1, y1 = box
    p0, p1 = pg.cell([x0, y0], t), pg.cell([x1, y1], t)
    if p0[0] < 0 or p0[1] < 0 or p1[0] > CELL[0] or p1[1] > CELL[1]:
        raise ValueError(f'{name}: painting falls outside the calculated cell')


def layer_cells(paints, selection, t):
    """Resize the complete A body/regions first, then split into complements.

    A and front share a single source and mask partition at final resolution.
    Independently downsampling cut images can create a translucent seam.
    """
    import numpy as np
    from PIL import Image
    full = {who: cell_image(im, t, Image.Resampling.BICUBIC) for who, im in paints.items()}
    a, b = (np.array(full[who].resize(HALF, Image.Resampling.LANCZOS)) for who in ('A', 'B'))
    masks = {who: np.array(Image.fromarray(writer.regions(np.asarray(full[who]), role)).resize(
        HALF, Image.Resampling.NEAREST)) for who, role in (('A', 'a'), ('B', 'b'))}
    chosen = np.asarray(cell_image(selection, t, Image.Resampling.NEAREST).resize(
        HALF, Image.Resampling.NEAREST)) > 127
    chosen &= a[..., 3] > 0
    def part(pixels, mask, keep):
        out, reg = pixels.copy(), mask.copy()
        out[~keep] = 0
        reg[~keep | (out[..., 3] == 0)] = 0
        return Image.fromarray(out), Image.fromarray(reg)
    return {'a': part(a, masks['A'], ~chosen), 'front': part(a, masks['A'], chosen),
            'b': part(b, masks['B'], np.ones(chosen.shape, dtype=bool))}


def compile_pair(src, paintings, out):
    from PIL import Image
    src, paintings, out = (Path(p).resolve() for p in (src, paintings, out))
    if out.exists():
        raise ValueError('output must not exist (no overwriting)')
    if out in (ROOT, ROOT / 'assets', ROOT / 'src') or ROOT / 'assets' in out.parents or ROOT / 'src' in out.parents:
        raise ValueError('preview output must not be in runtime assets or source')
    keys = json.loads((src / 'keys.json').read_text())
    manifest = json.loads((paintings / 'registration.json').read_text())
    validate_inputs(keys, manifest)
    size = tuple(keys['size'])
    boxes = []
    for k in KEYS:
        box = {}
        for who in ('A', 'B'):
            ref = rgba(src / f'{who}_k{k:03d}.png', size)
            bb = ref.getchannel('A').point(lambda p: 255 if p > 127 else 0).getbbox()
            if not bb:
                raise ValueError(f'empty solo render {who} frame {k}')
            box[who] = list(bb)
        boxes.append(box)
    metadata = pg.pair_data(keys, boxes, end=-.8)
    metadata['headOver'] = sorted(manifest.get('headOver', []))
    ts = pg.transforms(keys, boxes)
    sheets = {role: (Image.new('RGBA', SHEET), Image.new('L', SHEET)) for role in ROLES}
    preview = Image.new('RGBA', SHEET, (40, 40, 50, 255))
    receipts = {}
    for i, (k, t) in enumerate(zip(KEYS, ts)):
        refs = {who: rgba(src / f'{who}_k{k:03d}.png', size) for who in ('A', 'B')}
        paints = {}
        for who, ref in refs.items():
            n = f'{who}_k{k:03d}.png'
            paints[who], receipts[n] = register(rgba(paintings / n), ref, manifest['paintings'][n], n)
            reject_cell_clip(paints[who], t, n)
        selection = front_selection(refs['A'], refs['B'], rgba(src / f'AB_k{k:03d}_ids.png', size))
        cells = layer_cells(paints, selection, t)
        xy = ((i % 4) * HALF[0], (i // 4) * HALF[1])
        for role, (art, mask) in cells.items():
            sheets[role][0].paste(art, xy)
            sheets[role][1].paste(mask, xy)
        for role in ROLES:
            preview.alpha_composite(cells[role][0], xy)
    # Same writer and file format as the game. Only an average pack is staged;
    # neither fake builds nor an index/registry entry are emitted.
    out.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix='pair-preview-', dir=out.parent) as temp:
        staging = Path(temp) / 'result'
        staging.mkdir()
        for role, (art, mask) in sheets.items():
            art.save(staging / f'{ART}_{role}_{BUILD}.webp', quality=88, alpha_quality=100, method=4)
            mask.save(staging / f'{ART}_{role}_{BUILD}_mask.png', optimize=True)
        writer.pack(ART, BUILD, staging)
        (staging / 'snap_suplex.json').write_text(json.dumps(metadata, separators=(',', ':')) + '\n')
        (staging / 'preview-report.json').write_text(json.dumps({
            'status': 'average-only preview; not ready for runtime',
            'build': BUILD, 'move': 'snap_suplex', 'frames': KEYS, 'registrations': receipts,
        }, indent=2) + '\n')
        preview.save(staging / 'preview.png')
        staging.rename(out)
    return metadata


def main():
    p = argparse.ArgumentParser(description=__doc__)
    for name in ('keyposes', 'paintings', 'out'):
        p.add_argument(name, type=Path)
    args = p.parse_args()
    compile_pair(args.keyposes, args.paintings, args.out)
    print(f'PAIR PREVIEW {ART}_{BUILD}: {args.out} (not activated)')


if __name__ == '__main__':
    main()
