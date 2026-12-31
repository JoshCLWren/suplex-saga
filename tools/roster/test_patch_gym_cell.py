"""Pixel-level test for the optional authoring-side lossless single-cell paste."""
import unittest

from PIL import Image
from patch_gym_cell import replace_cell


class ReplaceGymCell(unittest.TestCase):
    def test_preserves_nonselected_translucent_rgba_samples(self):
        original = Image.new("RGBA", (3, 2), (23, 137, 211, 1))
        original.putpixel((0, 0), (200, 22, 113, 0))
        rendered = Image.new("RGBA", original.size, (1, 2, 3, 255))
        result = replace_cell(original, rendered, (1, 1, 1, 1))
        self.assertEqual(result.getpixel((1, 1)), (1, 2, 3, 255))
        self.assertEqual(original.getpixel((1, 1)), (23, 137, 211, 1))
        for point in [(0, 0), (1, 0), (2, 0), (0, 1), (2, 1)]:
            self.assertEqual(result.getpixel(point), original.getpixel(point))

    def test_rejects_blank_or_out_of_range_cell(self):
        original = Image.new("RGBA", (2, 2))
        with self.assertRaises(ValueError):
            replace_cell(original, original, (0, 0, 1, 1))
        with self.assertRaises(ValueError):
            replace_cell(original, original, (2, 2, 1, 1))
