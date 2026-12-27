"""build-pairs.py leaves moves made from Blender alone. The picture libraries are stubbed: CI has none.

    python3 -m unittest discover -s tools/blender/tests -p 'test_*.py'
"""

from __future__ import annotations

import importlib.util
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

SCRIPTS = Path(__file__).resolve().parents[3] / 'scripts'
sys.path.insert(0, str(SCRIPTS))
import pair_output  # noqa: E402

STUBS = ('cv2', 'numpy', 'PIL', 'scipy')


def load_builder():
    spec = importlib.util.spec_from_file_location('build_pairs', SCRIPTS / 'build-pairs.py')
    module = importlib.util.module_from_spec(spec)
    with mock.patch.dict(sys.modules, {name: mock.MagicMock() for name in STUBS}):
        spec.loader.exec_module(module)
    return module


class InProcess:
    """A process pool that runs in this process, so the stand-ins below are the ones called."""

    def __init__(self, workers):
        pass

    def __enter__(self):
        return self

    def __exit__(self, *exc):
        return False

    def map(self, fn, items):
        return [fn(item) for item in items]


class Registry(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.data = Path(folder.name) / 'data'
        self.out = Path(folder.name) / 'out'
        self.data.mkdir()
        self.out.mkdir()
        self.list = Path(folder.name) / 'blender-pairs.json'
        self.built = []

    def files(self, move_id: str, art: str):
        (self.data / f'{move_id}.json').write_text('{}\n')
        for b in pair_output.BUILDS:
            (self.out / f'{art}_{b}.bin').write_bytes(b'x')

    def index(self, *entries: tuple[str, str]):
        lines = [f"  {i}: {{ art: '{art}', data: {i} }}," for i, art in entries]
        (self.data / 'index.ts').write_text('\n'.join(lines) + '\n')

    def run_builder(self, registry: str, moves: list[str]) -> str:
        self.list.write_text(registry)
        builder = load_builder()

        def build(move):
            move_id = builder.settings(move)['id']
            self.built.append(move_id)
            self.files(move_id, move)
            return move_id

        stand_ins = {'OUT': self.out, 'DATA': self.data, 'all_moves': lambda: moves, 'build': build,
                     'pack': lambda art, b: None, 'ProcessPoolExecutor': InProcess, 'print': lambda *a, **k: None}
        with mock.patch.object(pair_output, 'REGISTRY', self.list), mock.patch.dict(builder.__dict__, stand_ins):
            builder.main()
        return (self.data / 'index.ts').read_text()

    def test_a_registered_move_is_not_built_and_keeps_its_entry(self):
        self.files('fake_move', 'fake_move_3d')
        self.files('snap_suplex', 'snap_suplex_3d')
        self.index(('snap_suplex', 'snap_suplex_3d'), ('fake_move', 'fake_move_3d'))
        index = self.run_builder('["snap_suplex", "fake_move"]', ['suplex', 'body_slam'])
        self.assertEqual(self.built, ['body_slam'])
        self.assertIn("  fake_move: { art: 'fake_move_3d', data: fake_move },", index)
        self.assertIn("  snap_suplex: { art: 'snap_suplex_3d', data: snap_suplex },", index)
        self.assertIn("  body_slam: { art: 'body_slam', data: body_slam },", index)

    def test_an_empty_registry_builds_every_move_with_the_first_made_first(self):
        index = self.run_builder('[]', ['suplex', 'apex_cutter', 'body_slam'])
        self.assertEqual(self.built, ['snap_suplex', 'apex_cutter', 'body_slam'])
        self.assertEqual([line.split(':')[0].strip() for line in index.splitlines() if line.startswith('  ')],
                         ['snap_suplex', 'apex_cutter', 'body_slam'])

    def test_a_registered_move_with_a_missing_pack_is_refused(self):
        self.files('fake_move', 'fake_move_3d')
        (self.out / 'fake_move_3d_giant.bin').unlink()
        self.index(('fake_move', 'fake_move_3d'))
        with self.assertRaisesRegex(ValueError, 'fake_move_3d_giant.bin'):
            self.run_builder('["fake_move"]', ['body_slam'])

    def test_a_registered_move_with_no_entry_is_refused(self):
        with self.assertRaisesRegex(ValueError, 'no entry'):
            self.run_builder('["fake_move"]', ['body_slam'])

    def test_duplicate_ids_are_refused(self):
        with self.assertRaisesRegex(ValueError, 'two builds'):
            self.run_builder('[]', ['suplex', 'snap_suplex'])
        with self.assertRaisesRegex(ValueError, 'listed twice'):
            self.run_builder('["a", "a"]', ['body_slam'])


class MoveList(unittest.TestCase):
    def test_leg_map_sheets_are_not_moves(self):
        builder = load_builder()
        sheets = ['suplex_a', 'anchor_armbar', 'anchor_armbar_a', 'anchor_armbar_a_lean', 'anchor_armbar_legmap',
                  'anchor_armbar_a_giant_legmap', 'anchor_armbar_a_front_legmap']
        listing = ''.join(f'assets/sprites/parts/pair_{name}.webp\n' for name in sheets)
        with mock.patch.object(builder.subprocess, 'check_output', return_value=listing):
            self.assertEqual(builder.all_moves(), ['suplex', 'anchor_armbar'])


if __name__ == '__main__':
    unittest.main()
