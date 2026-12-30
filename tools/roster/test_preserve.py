"""Focused source-quality adapter regression: python -m unittest discover -s tools/roster -p test_preserve.py."""
import math
import unittest

from preserve import adapt, names, pack, unpack


class PreserveTest(unittest.TestCase):
    @staticmethod
    def fixture():
        bones = list(names())
        # Synthetic document with realistic reference fields plus a non-joint node whose name must not change.
        nodes = [{'name': 'mixamorig:' + bone, 'translation': [0.1, 0.2, 0.3]} for bone in bones]
        nodes.append({'name': 'Head', 'mesh': 0, 'skin': 0})
        return {
            'asset': {'version': '2.0'},
            'scene': 0,
            'scenes': [{'nodes': list(range(len(nodes)))}],
            'nodes': nodes,
            'skins': [{'joints': list(range(len(bones))), 'inverseBindMatrices': 0}],
            'meshes': [{'primitives': [{'indices': 0, 'material': 0}]}],
            'accessors': [{'count': 30}],
            'bufferViews': [{'buffer': 0, 'byteLength': 8}],
            'buffers': [{'byteLength': 8}],
            'images': [{'bufferView': 0, 'mimeType': 'image/jpeg'}],
            'textures': [{'source': 0}, {'source': 0}, {'source': 0}],
            'materials': [{'normalTexture': {'index': 1}, 'occlusionTexture': {'index': 2},
                           'pbrMetallicRoughness': {'baseColorTexture': {'index': 0},
                                                    'metallicRoughnessTexture': {'index': 2}}}],
        }

    def test_all_original_binary_material_and_binding_data_are_preserved(self):
        original = self.fixture()
        binary = b'12345678'
        doc, out_bin = unpack(adapt(pack(original, binary)))
        self.assertEqual(out_bin, binary)
        for key in original.keys() - {'nodes', 'scenes'}:
            self.assertEqual(doc[key], original[key])
        for i, source in enumerate(names()):
            self.assertEqual(doc['nodes'][i], {
                **original['nodes'][i], 'name': names()[source],
            })
        self.assertEqual(doc['nodes'][52], original['nodes'][52])
        self.assertEqual(doc['scenes'][0]['nodes'], [53])
        self.assertEqual(doc['nodes'][53]['children'], original['scenes'][0]['nodes'])
        self.assertEqual(doc['nodes'][53]['rotation'], [0, math.sqrt(.5), 0, math.sqrt(.5)])

    def test_refuses_missing_or_duplicate_joint(self):
        original = self.fixture()
        original['skins'][0]['joints'].pop()
        with self.assertRaisesRegex(ValueError, 'Missing Mixamo joints'):
            adapt(pack(original, b'12345678'))
        original = self.fixture()
        original['nodes'][1]['name'] = original['nodes'][0]['name']
        with self.assertRaisesRegex(ValueError, 'duplicate Mixamo joint'):
            adapt(pack(original, b'12345678'))

    def test_refuses_animated_or_truncated_sources(self):
        original = self.fixture()
        original['animations'] = [{'name': 'old clip'}]
        with self.assertRaisesRegex(ValueError, 'model-only'):
            adapt(pack(original, b'12345678'))
        with self.assertRaisesRegex(ValueError, 'complete glTF'):
            adapt(pack(self.fixture(), b'12345678')[:-1])


if __name__ == '__main__':
    unittest.main()
