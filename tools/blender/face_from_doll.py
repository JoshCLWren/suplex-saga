"""Pure, view-independent sampling of existing 2D doll face artwork.

The source image is three-quarter art, not an orthographic texture. Sample the
visible half into a canonical frontal feature field, mirror that *feature*
field only, and separately color the rear/neck/ear regions. This is deliberately
a source-art resampling module: no new portrait is painted or generated.
All positions are normalized measurements of the existing digital rig.
"""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
import struct
import zlib

import numpy as np

CELL = 384
COLS = 8

# The actual registered atlas has one scar on the camera-near hemisphere in
# cells 06 and 21 (source face looks right). Local crop-normalized centerline
# landmarks are intentionally per identity; no invented scar on the far side.
# y, x, half-width. Preserve the observed side exactly, and resample only the
# narrow marked stripe from surrounding pixels of that same source cell when
# synthesizing the occluded side. Other expressions remain unchanged.
SCAR_LANDMARKS = {
    6: ((.20, .61, .018), (.30, .58, .030), (.39, .53, .037),
        (.48, .51, .037), (.56, .49, .032), (.64, .45, .033),
        (.72, .40, .028), (.82, .38, .020)),
    21: ((.23, .53, .012), (.32, .51, .022), (.40, .49, .024),
         (.48, .49, .024), (.56, .46, .020), (.64, .41, .019),
         (.70, .38, .012)),
}

# The proof camera's three-quarter view is -35 degrees from canonical front;
# its visible (source-near) hemisphere is negative canonical x.
SOURCE_NEAR_SIGN = -1


def smoothstep(lo: float, hi: float, x: np.ndarray) -> np.ndarray:
    t = np.clip((x - lo) / (hi - lo), 0, 1)
    return t * t * (3 - 2 * t)


def cells(sheet: np.ndarray, *, cell: int = CELL, cols: int = COLS) -> list[np.ndarray]:
    """Read a contiguous row-major identity catalogue; reject gaps, not invent a face."""
    if sheet.ndim != 3 or sheet.shape[2] != 4:
        raise ValueError('face sheet must be RGBA')
    height, width = sheet.shape[:2]
    if width != cols * cell or height % cell:
        raise ValueError('face sheet dimensions do not match the doll grid')
    result = []
    empty = False
    for i in range(height // cell * cols):
        row, col = divmod(i, cols)
        tile = sheet[row * cell:(row + 1) * cell, col * cell:(col + 1) * cell]
        if not np.any(tile[..., 3] > 0.8):
            empty = True
        elif empty:
            raise ValueError(f'face cell {i} follows a missing identity')
        else:
            result.append(tile)
    if not result:
        raise ValueError('no face cells')
    return result


@dataclass(frozen=True)
class Face:
    rgba: np.ndarray
    skin_mask: np.ndarray
    near_eye: tuple[float, float]
    skin: np.ndarray
    shade: np.ndarray
    identity: int | None = None


def prepare(tile: np.ndarray, *, identity: int | None = None) -> Face:
    """Crop opaque content, locate the broad near eye, and sample the source palette."""
    ys, xs = np.nonzero(tile[..., 3] > 0.85)
    if not len(xs):
        raise ValueError('empty face')
    rgba = tile[ys.min():ys.max() + 1, xs.min():xs.max() + 1].astype(np.float32)
    h, w = rgba.shape[:2]
    yy, xx = np.indices((h, w), dtype=np.float32)
    xx /= max(1, w - 1)
    yy /= max(1, h - 1)
    rgb, alpha = rgba[..., :3], rgba[..., 3]
    luminance = rgb.mean(2)
    saturation = np.ptp(rgb, axis=2)
    # All current cells show the near eye in this part of the crop. A low
    # contrast future cell is rejected rather than silently using another face.
    eye = (
        (xx > 0.39) & (xx < 0.68) & (yy > 0.37) & (yy < 0.65)
        & (alpha > 0.85) & (luminance > 0.68) & (saturation < 0.27)
        & (rgb[..., 2] > 0.55)
    )
    if eye.sum() < 6:
        raise ValueError('near-eye landmark ambiguous; inspect source cell')
    near_eye = float(np.median(xx[eye])), float(np.median(yy[eye]))
    # Skin excludes the painted eye whites, brows, iris and darkest outlines.
    warm = (
        (rgb[..., 0] > rgb[..., 1] + 0.06)
        & (rgb[..., 1] > rgb[..., 2] + 0.04)
        & (luminance > 0.24) & (alpha > 0.85)
    )
    palette = warm & (yy > 0.12) & (yy < 0.45) & (xx > 0.30) & (xx < 0.83)
    if palette.sum() < 20:
        raise ValueError('skin palette ambiguous; inspect source cell')
    samples = rgb[palette]
    light = samples[samples.mean(1) >= np.median(samples.mean(1))]
    dark = samples[samples.mean(1) <= np.quantile(samples.mean(1), 0.30)]
    return Face(rgba, warm.astype(np.float32), near_eye,
                np.median(light, axis=0), np.median(dark, axis=0), identity)


def bilinear(image: np.ndarray, x: np.ndarray, y: np.ndarray) -> np.ndarray:
    """Sample normalized coordinates without reading outside a cell."""
    h, w = image.shape[:2]
    x = np.clip(x, 0, 1) * (w - 1)
    y = np.clip(y, 0, 1) * (h - 1)
    x0, y0 = np.floor(x).astype(int), np.floor(y).astype(int)
    x1, y1 = np.minimum(x0 + 1, w - 1), np.minimum(y0 + 1, h - 1)
    fx, fy = x - x0, y - y0
    if image.ndim == 3:
        fx, fy = fx[:, None], fy[:, None]
    return ((1 - fx) * image[y0, x0] + fx * image[y0, x1]) * (1 - fy) + (
        (1 - fx) * image[y1, x0] + fx * image[y1, x1]) * fy


def frontal_coordinates(face: Face, x: np.ndarray, y: np.ndarray,
                        target_eye: tuple[float, float]) -> tuple[np.ndarray, np.ndarray]:
    """Map a symmetric target front field to the source's visible half.

    x is signed normalized width with 0 on the sagittal plane; y is top-down
    normalized height. The target eye position is measured from the eye mesh.
    The near-eye landmark controls both horizontal and vertical alignment.
    """
    ex, ey = face.near_eye
    tx, ty = target_eye
    tx, ty = np.clip(tx, 0.20, 0.65), np.clip(ty, 0.30, 0.67)
    sy = np.interp(y, [0, ty * 0.7, ty, ty + (1 - ty) * 0.38, 1],
                  [0, ey * 0.7, ey, ey + (1 - ey) * 0.38, 1])
    # The visible half's medial boundary curves with the original portrait:
    # forehead centre, bridge, nose, lip centre and chin. The ear is excluded.
    medial = np.interp(sy, [0, 0.32, ey, 0.67, 0.80, 1],
                       [0.61, 0.70, min(0.89, ex + 0.28), 0.82, 0.72, 0.69])
    outer = np.interp(sy, [0, ey, 0.80, 1], [0.38, 0.30, 0.34, 0.54])
    # Warp the brow/eye band to the actual socket, then taper the same
    # half-face warp toward chin and forehead (not a whole-image projection).
    eye_band = np.exp(-((sy - ey) / 0.16) ** 2)
    mid = (medial + outer) * 0.5 * (1 - eye_band) + ex * eye_band
    mid = np.minimum(medial - 0.01, np.maximum(outer + 0.01, mid))
    q = np.clip(np.abs(x), 0, 1)
    sx = np.where(q <= tx, medial + (mid - medial) * q / tx,
                  mid + (outer - mid) * (q - tx) / (1 - tx))
    return sx, sy


def feature_weight(x: np.ndarray, y: np.ndarray, front: np.ndarray,
                   normal_forward: np.ndarray) -> np.ndarray:
    """Facial ink is forbidden on the side/back/scalp/neck, independent of UV."""
    return (smoothstep(0.56, 0.78, front)
            * smoothstep(-0.02, 0.34, normal_forward)
            * (1 - smoothstep(0.76, 0.96, np.abs(x)))
            * smoothstep(0.06, 0.19, y)
            * (1 - smoothstep(0.86, 1.02, y)))


def source_samples(face: Face, x: np.ndarray, sx: np.ndarray,
                   sy: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """Original near-side ink, local same-cell resampling only on the hidden side.

    This is a narrowly documented reconstruction of an occluded region, not
    an exact observation of the hidden cheek. Never change source-near pixels.
    """
    art = bilinear(face.rgba, sx, sy)
    skin = bilinear(face.skin_mask, sx, sy)
    path = SCAR_LANDMARKS.get(face.identity)
    if path is None:
        return art, skin
    yy, xx, widths = np.asarray(path).T
    center = np.interp(sy, yy, xx)
    half = np.interp(sy, yy, widths)
    extent = (smoothstep(yy[0]-.016, yy[0]+.016, sy)
              * (1-smoothstep(yy[-1]-.016, yy[-1]+.016, sy)))
    hidden = x * SOURCE_NEAR_SIGN < 0
    weight = hidden * extent * (1-smoothstep(half,half+.018,np.abs(sx-center)))
    # Read clean neighboring source pixels on either edge of the scar at the
    # same row. Preserve surrounding brows/creases through local interpolation.
    radius = half + .035
    left, right = center-radius, center+radius
    f = np.clip((sx-left)/(2*radius),0,1)
    fill = bilinear(face.rgba,left,sy)*(1-f[:,None])+bilinear(face.rgba,right,sy)*f[:,None]
    fill_skin = bilinear(face.skin_mask,left,sy)*(1-f)+bilinear(face.skin_mask,right,sy)*f
    return art*(1-weight[:,None])+fill*weight[:,None], skin*(1-weight)+fill_skin*weight


def sample(face: Face, x: np.ndarray, y: np.ndarray, front: np.ndarray,
           normals: np.ndarray, target_eye: tuple[float, float]) -> tuple[np.ndarray, np.ndarray]:
    """Return sRGB source-color samples and skin-only mask for modular recoloring.

    normals are in the model's canonical frame: X left/right, -Y forward,
    Z up. front is 0 rear and 1 front of the digital skull bounding box.
    Face ink and ear ink are disjoint regions; no facial pixels are ever
    sampled onto hidden rear surfaces. The neck uses the same source palette.
    """
    forward = -normals[:, 1]
    bright = np.clip(0.40 + 0.40 * np.maximum(0, forward)
                     + 0.20 * np.maximum(0, normals[:, 2]), 0, 1)
    base = face.shade[None, :] * (1 - bright[:, None]) + face.skin[None, :] * bright[:, None]
    sx, sy = frontal_coordinates(face, x, y, target_eye)
    art, source_skin = source_samples(face, x, sx, sy)
    weight = feature_weight(x, y, front, forward) * smoothstep(0.75, 0.95, art[:, 3])
    rgb = base * (1 - weight[:, None]) + art[:, :3] * weight[:, None]
    skin = (1 - weight) + weight * source_skin
    # The one visible source ear is sampled separately onto both side patches.
    # Neither ear receives eye, mouth, brow or other frontal ink.
    ex = 0.06 + 0.13 * np.clip(front, 0, 1)
    ey = 0.41 + 0.36 * np.clip((y - 0.36) / 0.51, 0, 1)
    ear = bilinear(face.rgba, ex, ey)
    ew = (smoothstep(0.83, 0.95, np.abs(x))
          * smoothstep(0.18, 0.38, front) * (1 - smoothstep(0.72, 0.84, front))
          * smoothstep(0.31, 0.43, y) * (1 - smoothstep(0.76, 0.87, y))
          * smoothstep(0.20, 0.52, np.abs(normals[:, 0]))
          * smoothstep(0.8, 0.96, ear[:, 3]))
    rgb = rgb * (1 - ew[:, None]) + ear[:, :3] * ew[:, None]
    skin = skin * (1 - ew) + ew * bilinear(face.skin_mask, ex, ey)
    return rgb.astype(np.float32), skin.astype(np.float32)

def write_rgb_png(path: Path | str, rgb: np.ndarray) -> None:
    """Write byte-exact sRGB/mask values from bottom-up UV raster rows.

    Keep image color management out of the transfer. The game reads the RGB
    texture as sRGB and the mask as numeric bytes; no Blender gamma step.
    """
    if rgb.ndim != 3 or rgb.shape[2] != 3:
        raise ValueError('PNG expects an RGB array')
    h, w = rgb.shape[:2]
    encoded = np.clip(np.rint(rgb[::-1] * 255), 0, 255).astype(np.uint8)
    scanlines = b''.join(b'\x00' + row.tobytes() for row in encoded)

    def chunk(kind: bytes, data: bytes) -> bytes:
        return struct.pack('>I', len(data)) + kind + data + struct.pack('>I', zlib.crc32(kind + data))

    header = struct.pack('>2I5B', w, h, 8, 2, 0, 0, 0)
    Path(path).write_bytes(b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', header)
                           + chunk(b'IDAT', zlib.compress(scanlines, 6)) + chunk(b'IEND', b''))
