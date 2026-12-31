"""Lossless selected-cell authoring patch: read original PNG, receive renderer PNG on stdin.

The exact cell bounds come from the shared game sheet layout in faces.entry.ts.
Pillow is only an authoring dependency, not a game/runtime or CI dependency.
"""
import io
import sys

from PIL import Image


def replace_cell(original: Image.Image, rendered: Image.Image, bounds: tuple[int, int, int, int]) -> Image.Image:
    """Paste raw RGBA samples from the renderer into the original, with no alpha compositing."""
    x, y, width, height = bounds
    if original.mode != "RGBA" or rendered.mode != "RGBA" or original.size != rendered.size:
        raise ValueError("Expected two same-sized RGBA gym PNGs.")
    if x < 0 or y < 0 or width <= 0 or height <= 0 or x + width > original.width or y + height > original.height:
        raise ValueError("Gym frame lies outside the sheet.")
    box = (x, y, x + width, y + height)
    new_cell = rendered.crop(box)
    if new_cell.getchannel("A").getbbox() is None:
        raise ValueError("Rendered gym frame has no visible body pixels.")
    out = original.copy()
    out.paste(new_cell, box)
    return out


def replace_cells(original: Image.Image, rendered: Image.Image, bounds: list[tuple[int, int, int, int]]) -> Image.Image:
    out = original
    for box in bounds:
        out = replace_cell(out, rendered, box)
    return out


if __name__ == "__main__":
    if len(sys.argv) < 6 or (len(sys.argv) - 2) % 4:
        raise SystemExit("Usage: patch_gym_cell.py ORIGINAL X Y WIDTH HEIGHT [X Y WIDTH HEIGHT ...] < rendered.png > result.png")
    with Image.open(sys.argv[1]) as original, Image.open(io.BytesIO(sys.stdin.buffer.read())) as rendered:
        boxes = [tuple(map(int, sys.argv[i:i + 4])) for i in range(2, len(sys.argv), 4)]
        replace_cells(original, rendered, boxes).save(sys.stdout.buffer, format="PNG", compress_level=9)
