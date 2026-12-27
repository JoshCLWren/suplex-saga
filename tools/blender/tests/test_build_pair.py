"""Offline compiler tests. Metadata checks run in ordinary CI; image tests use the listed local art deps."""
import importlib.util
import io
import json
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import build_pair as bp

HAS_ART = all(importlib.util.find_spec(p) is not None for p in ('PIL', 'numpy', 'scipy'))


def geometry():
    def man(x):
        return {'head': {'top': [x, 26], 'tilt': 0, 'left': 0},
                'points': {'head': [x, 32]}, 'mat': [x, 112]}
    return {'move': 'snap_suplex', 'fps': 30, 'step': 1, 'size': [160, 128],
            'keys': [{'frame': k, 'ms': round(k * 1000 / 30),
                      'men': {'A': man(58), 'B': man(91)}} for k in bp.KEYS]}


def manifest():
    return {'paintings': {n: {'landmarks': [], 'reviewed': True, 'headless': True} for n in bp.names()}}


class Metadata(unittest.TestCase):
    def test_requires_exact_eight_keys_and_sixteen_inputs(self):
        k, m = geometry(), manifest()
        bp.validate_inputs(k, m)
        k['keys'][6]['frame'] = 26
        with self.assertRaisesRegex(ValueError, 'frames'):
            bp.validate_inputs(k, m)
        k = geometry()
        m['paintings'].pop('A_k000.png')
        with self.assertRaisesRegex(ValueError, 'sixteen'):
            bp.validate_inputs(k, m)

    def test_headless_and_alignment_must_be_reviewed(self):
        k, m = geometry(), manifest()
        m['paintings']['A_k000.png']['headless'] = False
        with self.assertRaisesRegex(ValueError, 'reviewed'):
            bp.validate_inputs(k, m)
        m = manifest()
        m['headOver'] = [1]
        with self.assertRaisesRegex(ValueError, 'visibility'):
            bp.validate_inputs(k, m)


@unittest.skipUnless(HAS_ART, 'image dependencies: uv run --with pillow --with numpy --with scipy')
class Images(unittest.TestCase):
    def fixture(self, root):
        from PIL import Image, ImageDraw
        src, paints = root / 'export', root / 'paintings'
        src.mkdir()
        paints.mkdir()
        k, m = geometry(), manifest()
        (src / 'keys.json').write_text(json.dumps(k))
        (paints / 'registration.json').write_text(json.dumps(m))
        for f in bp.KEYS:
            ids = Image.new('RGBA', (160, 128))
            d = ImageDraw.Draw(ids)
            for who, x, color in (('B', 91, (35, 75, 170, 255)), ('A', 58, (180, 30, 30, 255))):
                solo = Image.new('RGBA', (160, 128))
                s = ImageDraw.Draw(solo)
                s.rectangle((x-21, 35, x+21, 112), fill=color)
                s.ellipse((x-10, 15, x+10, 37), fill=(195, 125, 90, 255))
                solo.save(src / f'{who}_k{f:03d}.png')
                # Synthetic, headless source painting; keyed magenta, not real artwork.
                paint = Image.new('RGBA', (160, 128), (255, 0, 255, 255))
                ImageDraw.Draw(paint).rectangle((x-21, 35, x+21, 112), fill=color)
                paint.save(paints / f'{who}_k{f:03d}.png')
                ident = (255, 0, 0, 255) if who == 'A' else (0, 0, 255, 255)
                d.rectangle((x-21, 35, x+21, 112), fill=ident)
                d.ellipse((x-10, 15, x+10, 37), fill=ident)
            ids.save(src / f'AB_k{f:03d}_ids.png')
        return src, paints

    def test_pack_is_deterministic_and_contains_only_average(self):
        import numpy as np
        from PIL import Image
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            src, paints = self.fixture(root)
            out, other = root / 'output', root / 'output2'
            meta = bp.compile_pair(src, paints, out)
            bp.compile_pair(src, paints, other)
            pack = out / f'{bp.ART}_average.bin'
            self.assertEqual(pack.read_bytes(), (other / pack.name).read_bytes())
            self.assertEqual(set(meta['pairs']), {'average_average'})
            self.assertEqual(meta['at'], [220 + round(k * 1000 / 30) for k in bp.KEYS])
            self.assertEqual(sorted(p.name for p in out.iterdir()),
                             ['preview-report.json', 'preview.png', 'snap_suplex.json', pack.name])
            payload = pack.read_bytes()
            n = int.from_bytes(payload[:4], 'little')
            header = json.loads(payload[4:4+n])
            cursor = 4 + n
            images = {}
            for name, length in header:
                images[name] = np.asarray(Image.open(io.BytesIO(payload[cursor:cursor+length])).convert(
                    'L' if name.endswith('.png') else 'RGBA'))
                self.assertEqual(images[name].shape[:2], (1024, 1536))
                cursor += length
            self.assertEqual(cursor, len(payload))
            a, front = (images[f'{bp.ART}_{role}_average.webp'] for role in ('a', 'front'))
            self.assertTrue((front[..., 3] > 0).any())
            self.assertFalse(((a[..., 3] > 0) & (front[..., 3] > 0)).any())
            for role in bp.ROLES:
                reg = images[f'{bp.ART}_{role}_average_mask.png']
                self.assertTrue(set(np.unique(reg)).issubset({0, 40, 120, 160, 200, 240}))
            with self.assertRaisesRegex(ValueError, 'must not exist'):
                bp.compile_pair(src, paints, out)

    def test_affine_registration_and_reject_wrong_id_pass(self):
        from PIL import Image, ImageDraw
        import numpy as np
        ref = Image.new('RGBA', (100, 100))
        ImageDraw.Draw(ref).rectangle((30, 30, 60, 80), fill='red')
        paint = Image.new('RGBA', (100, 100), 'magenta')
        ImageDraw.Draw(paint).rectangle((10, 20, 40, 70), fill='red')
        spec = {'landmarks': [[[10, 20], [30, 30]], [[40, 20], [60, 30]], [[10, 70], [30, 80]]]}
        registered, receipt = bp.register(paint, ref, spec, 'translated')
        self.assertLess(receipt['residual_px'], .001)
        np.testing.assert_array_equal(np.asarray(registered)[..., 3], np.asarray(ref)[..., 3])
        with self.assertRaisesRegex(ValueError, 'ID pass'):
            bp.front_selection(ref, ref, Image.new('RGBA', ref.size))

    def test_complement_preserves_alpha_and_regions(self):
        from PIL import Image, ImageDraw
        import numpy as np
        a = Image.new('RGBA', bp.CELL)
        ImageDraw.Draw(a).rectangle((200, 300, 420, 700), fill=(190, 30, 30, 255))
        b = Image.new('RGBA', bp.CELL)
        select = Image.new('L', bp.CELL)
        ImageDraw.Draw(select).rectangle((310, 400, 420, 700), fill=255)
        t = {'s': 1, 'tx': 0, 'ty': 0}
        cells = bp.layer_cells({'A': a, 'B': b}, select, t)
        back, front = (np.asarray(cells[r][0]) for r in ('a', 'front'))
        self.assertFalse(((back[..., 3] > 0) & (front[..., 3] > 0)).any())
        np.testing.assert_array_equal(back[..., 3] + front[..., 3],
                                     np.asarray(a.resize(bp.HALF, Image.Resampling.LANCZOS))[..., 3])


if __name__ == '__main__':
    unittest.main()
