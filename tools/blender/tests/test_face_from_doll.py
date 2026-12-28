"""Fast source-only tests; no Blender and no rasterized 3D proof."""
import sys
import unittest
import tempfile
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / 'tools/blender'))
import face_from_doll as fd


class FaceFromDollTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        pixels = np.asarray(Image.open(ROOT / 'assets/sprites/doll/faces.webp').convert('RGBA'),
                            dtype=np.float32) / 255
        cls.sheet = pixels
        cls.faces = [fd.prepare(cell, identity=i) for i,cell in enumerate(fd.cells(pixels))]

    def test_all_existing_identities_have_source_landmarks(self):
        self.assertEqual(len(self.faces), 24)
        for face in self.faces:
            self.assertTrue(0.40 < face.near_eye[0] < 0.60)
            self.assertTrue(0.40 < face.near_eye[1] < 0.60)
            self.assertTrue(np.all(np.isfinite(face.skin)))

    def test_append_rows_without_hardcoded_count_or_fallback(self):
        sheet = np.concatenate((self.sheet, self.sheet[:384]), axis=0)
        self.assertEqual(len(fd.cells(sheet)), 32)
        sheet[0:384, 384:768] = 0
        with self.assertRaisesRegex(ValueError, 'missing identity'):
            fd.cells(sheet)

    def test_eye_socket_symmetry_is_local_to_face(self):
        x = np.array([-0.40, 0.40])
        y = np.array([0.48, 0.48])
        for face in self.faces:
            sx, sy = fd.frontal_coordinates(face, x, y, (0.40, 0.48))
            np.testing.assert_allclose(sx, face.near_eye[0])
            np.testing.assert_allclose(sy, face.near_eye[1])

    def test_rear_side_and_neck_never_get_frontal_ink(self):
        x = np.array([0, .99, 0, 0])
        y = np.array([.5, .5, 1.2, .5])
        front = np.array([0, .5, 1, 1])
        normal = np.array([1, 0, 1, 1])
        weights = fd.feature_weight(x, y, front, normal)
        np.testing.assert_allclose(weights, [0, 0, 0, 1])

    def test_scar_stays_exact_on_observed_side_only(self):
        for identity, path in fd.SCAR_LANDMARKS.items():
            face = self.faces[identity]
            yy, xx, _ = np.asarray(path).T
            yy, xx = yy[1:-1], xx[1:-1]
            original = fd.bilinear(face.rgba,xx,yy)
            near,_ = fd.source_samples(face,np.full(len(xx),-.4),xx,yy)
            far,_ = fd.source_samples(face,np.full(len(xx),.4),xx,yy)
            np.testing.assert_array_equal(near,original)
            self.assertGreater(np.max(np.abs(far-original)),.08)
            for x in (-.4,.4):
                clean_x = xx + .12
                actual,_ = fd.source_samples(face,np.full(len(xx),x),clean_x,yy)
                np.testing.assert_array_equal(actual,fd.bilinear(face.rgba,clean_x,yy))

    def test_unmarked_identities_still_sample_source_exactly(self):
        sx, sy = np.array([.5,.6]),np.array([.4,.6])
        for face in self.faces:
            if face.identity in fd.SCAR_LANDMARKS:
                continue
            observed,_ = fd.source_samples(face,np.array([-.4,.4]),sx,sy)
            np.testing.assert_array_equal(observed,fd.bilinear(face.rgba,sx,sy))

    def test_neutral_rear_not_duplicated_eye(self):
        face = self.faces[0]
        normals = np.array([[0, -1, 0], [0, 1, 0]])
        colors, skin = fd.sample(face, np.array([0.4, 0.4]), np.array([.48, .48]),
                                 np.array([1, 0]), normals, (.4, .48))
        self.assertEqual(float(skin[1]), 1)
        expected = face.shade * .6 + face.skin * .4
        np.testing.assert_allclose(colors[1], expected)
        self.assertFalse(np.allclose(colors[0], colors[1]))

    def test_png_transfer_preserves_srgb_bytes_and_mask_orientation(self):
        array = np.array([[[0.0, .25, 1.0]], [[.5, .75, .1]]], dtype=np.float32)
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / 'map.png'
            fd.write_rgb_png(path, array)
            observed = np.asarray(Image.open(path))
        expected = np.rint(array[::-1] * 255).astype(np.uint8)
        np.testing.assert_array_equal(observed, expected)

    def test_all_faces_produce_distinct_finite_source_samples(self):
        xx, yy = np.meshgrid(np.linspace(-.7, .7, 31), np.linspace(.2, .85, 39))
        n = len(xx.ravel())
        signatures = set()
        for face in self.faces:
            rgb, mask = fd.sample(face, xx.ravel(), yy.ravel(), np.ones(n),
                                  np.tile([0, -1, 0], (n, 1)), (.4, .48))
            self.assertTrue(np.all(np.isfinite(rgb)))
            self.assertTrue(np.all((mask >= 0) & (mask <= 1)))
            signatures.add(np.round(rgb * 255).astype(np.uint8).tobytes())
        self.assertEqual(len(signatures), 24)


if __name__ == '__main__':
    unittest.main()
