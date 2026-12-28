"""Prototype: source alpha masks on a measured common scalp, never on face/neck.

Coordinates match face_from_doll: x signed half-width, y crown to chin,
front 0 rear to 1 front. The source art is a common registered 384px doll
cell. This samples a single visible three-quarter field for each scalp side
rather than taking the maximum over unrelated camera projections. This is a
scalp selection only: detached curls, braids and long tails need actual
separate geometry; do not silently stretch the scalp mask onto the neck.
"""
from __future__ import annotations
from dataclasses import dataclass
import numpy as np
from face_from_doll import CELL, bilinear, smoothstep


@dataclass(frozen=True)
class HairStyle:
    rgba: np.ndarray
    above_crown: float
    below_chin: float
    detached: bool


def styles(sheet: np.ndarray, face_cell: np.ndarray) -> list[HairStyle]:
    """Read each actual registered hair style; never replace an empty cell."""
    if sheet.ndim != 3 or sheet.shape[2] != 4 or sheet.shape[0] != CELL or sheet.shape[1] % CELL:
        raise ValueError('hair sheet must contain a row of RGBA doll cells')
    fy, _ = np.nonzero(face_cell[..., 3] > .85)
    if not fy.size:
        raise ValueError('missing face landmark cell')
    height = max(1, fy.max() - fy.min())
    result = []
    for i in range(sheet.shape[1] // CELL):
        tile = sheet[:, i * CELL:(i + 1) * CELL].astype(np.float32)
        y, x = np.nonzero(tile[..., 3] > .85)
        if not len(y):
            raise ValueError(f'hair style {i} is empty')
        # Count actual disjoint regions with a tiny flood fill on opaque pixels.
        remaining = set(zip(y.tolist(), x.tolist()))
        components = []
        while remaining:
            stack = [remaining.pop()]
            count = 0
            while stack:
                a, b = stack.pop()
                count += 1
                for q in ((a-1,b),(a+1,b),(a,b-1),(a,b+1)):
                    if q in remaining:
                        remaining.remove(q)
                        stack.append(q)
            components.append(count)
        result.append(HairStyle(tile, max(0., (fy.min()-y.min())/height),
            max(0., (y.max()-fy.max())/height), sum(c > 30 for c in components)>1))
    return result


def scalp_weight(x: np.ndarray, y: np.ndarray, front: np.ndarray,
                 normals: np.ndarray, eye_y: float) -> np.ndarray:
    """Absolute facial safety policy before sampling any source alpha.

    The front forehead ends above the measured eye band; the temple may
    extend only on the far side of the socket. Rear crown/nape may extend
    lower, bounded by skull not neck. No front nose/chin/eye or neck triangle
    can become Hair even when the source silhouette covers its projection.
    """
    forward = -normals[:, 1]
    face = np.maximum(smoothstep(.64, .80, front), smoothstep(.12, .45, forward))
    temple = (1 - face) * smoothstep(.55, .85, np.abs(x))
    rear = (1 - face) * (1 - smoothstep(.24, .49, front))
    crown_limit = eye_y - .075
    limit = crown_limit + .16 * temple + .35 * rear
    return (1 - smoothstep(limit-.035, limit, y)) * (1 - smoothstep(.84, .94, y))


def sample(style: HairStyle, face_cell: np.ndarray, x: np.ndarray, y: np.ndarray,
           front: np.ndarray, normals: np.ndarray, eye_y: float) -> tuple[np.ndarray, np.ndarray]:
    """Project canonical scalp samples into original registered 2D hair cell."""
    fy, fx = np.nonzero(face_cell[..., 3] > .85)
    if not len(fy):
        raise ValueError('missing face landmark cell')
    # Source art faces right: canonical visible hemisphere recedes to the
    # left with lateral distance, while skull depth projects rightward.
    # The registered crop, not a style-specific bbox, preserves hairlines.
    sx = (.52 + .39*(front-.5)*2 - .29*np.abs(x))
    sy = y
    tx = (fx.min() + sx*(fx.max()-fx.min()))/(CELL-1)
    ty = (fy.min() + sy*(fy.max()-fy.min()))/(CELL-1)
    pixels = bilinear(style.rgba, tx, ty)
    valid = (tx>=0) & (tx<=1) & (ty>=0) & (ty<=1)
    return pixels[:, :3], pixels[:, 3] * valid * scalp_weight(x,y,front,normals,eye_y)


def select_polygons(sample_alphas: np.ndarray, safe_weights: np.ndarray,
                    threshold: float=.5) -> np.ndarray:
    """Each row contains centroid and vertices; never keep a dangerous corner."""
    if sample_alphas.shape != safe_weights.shape or sample_alphas.ndim != 2 or sample_alphas.shape[1]<4:
        raise ValueError('expected centroid and at least three vertex samples per polygon')
    return (sample_alphas[:, 0] > threshold) & (sample_alphas[:, 1:].mean(1) > threshold) & (safe_weights.min(1)>threshold)
