"""Correspondences for the Quaternius male rest pose and doll faces.webp."""

import numpy as np

from wrap_paint import sample_bilinear, smoothstep


# Top-down coordinates on a 144-unit cell. Near pupil, bridge x, nose base,
# lip centre, chin y, ear centre. Order follows the sheet, including the grin.
LANDMARKS = [
    (74, 69, 88, 89, 86, 86, 92, 108, 46, 75),
    (73, 69, 86, 89, 88, 85, 96, 113, 47, 75),
    (73, 69, 85, 88, 83, 86, 91, 112, 45, 76),
    (74, 69, 87, 89, 85, 86, 93, 109, 46, 75),
    (73, 69, 86, 88, 85, 85, 95, 111, 47, 76),
    (74, 70, 86, 89, 86, 85, 93, 109, 46, 76),
    (73, 69, 85, 88, 86, 84, 95, 110, 46, 76),
    (73, 69, 86, 89, 86, 85, 96, 113, 46, 75),
    (73, 70, 87, 89, 86, 85, 93, 110, 46, 76),
    (72, 67, 85, 88, 89, 84, 98, 116, 48, 74),
    (72, 69, 85, 88, 83, 85, 92, 112, 44, 75),
    (74, 70, 87, 90, 89, 86, 97, 115, 46, 75),
    (73, 70, 85, 89, 84, 86, 91, 113, 45, 76),
    (73, 70, 86, 88, 89, 84, 97, 114, 46, 77),
    (73, 70, 86, 89, 87, 85, 94, 113, 46, 76),
    (72, 70, 85, 87, 87, 84, 97, 114, 46, 76),
    (74, 70, 86, 89, 84, 85, 95, 112, 46, 76),
    (73, 70, 87, 89, 87, 85, 94, 112, 46, 75),
    (72, 69, 85, 88, 84, 85, 92, 111, 44, 75),
    (73, 69, 86, 88, 86, 85, 96, 111, 46, 75),
    (73, 71, 85, 88, 86, 85, 94, 113, 46, 77),
    (73, 70, 86, 88, 87, 85, 96, 113, 46, 76),
    (72, 69, 85, 88, 84, 85, 92, 113, 44, 75),
    (73, 70, 86, 88, 86, 84, 95, 112, 46, 76),
]


def sample_patches(cell, index, points, skin):
    """Use the same continuous coordinates on the eye and adjoining eyelids."""
    eye, lid, bridge, nose, base, mouth, lip, chin, ear, lobe = LANDMARKS[index]
    x, y, z = (points * 1000).T  # rest pose in mm, front is -Y
    x = np.abs(x)  # both sockets take the near eye and brow
    heights = [1580, 1622, 1646, 1655, 1680, 1699, 1720, 1760]
    v = np.interp(
        z, heights, [chin, lip, base, base - 3, lid + 7, lid, lid - 8, lid - 23]
    )
    centre = np.interp(
        z, heights, [mouth - 2, mouth, nose, nose, bridge, bridge, bridge, bridge]
    )
    # The mouth is wider than the bridge. Keep the cheek outside the ear.
    scale = np.interp(z, heights, [0.39, 0.51, 0.46, 0.46] + [(bridge - eye) / 33] * 4)
    u = centre - x * scale

    def patch(u, v, mask):
        rgba = sample_bilinear(
            cell, u * len(cell) / 144 - 0.5, len(cell) - 0.5 - v * len(cell) / 144
        )
        return (rgba[:, :3] - skin) * (mask * rgba[:, 3])[:, None]

    # Fade out on the temples and under the jaw before reaching the profile.
    front = smoothstep(-22, -55, y) * smoothstep(72, 54, x)
    front *= smoothstep(1580, 1597, z) * smoothstep(1760, 1730, z)
    front *= smoothstep(52, 32, x) + smoothstep(1610, 1640, z) * smoothstep(32, 52, x)
    front *= smoothstep(ear + 6, ear + 13, u)
    # Only the protruding pinna receives the inner ear colours.
    radius = ((y - 20) / 19) ** 2 + ((z - 1680) / 34) ** 2
    side = smoothstep(71, 81, x) * smoothstep(1, 0.4, radius)
    return (
        skin
        + patch(u, v, front)
        + patch(ear - (y - 20) * 0.28, lobe - (z - 1680) * 0.29, side)
    )
