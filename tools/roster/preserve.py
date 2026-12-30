"""Adapt a source-quality OpenGame model-only GLB to the file poser without touching its binary.

The old Blender clip retargeter is not used: this keeps the man's own joint lengths, geometry,
skin weights, texture bytes and PBR materials. It only aliases the 52 Mixamo joints and wraps
the original +Z-facing scene in a +90° Y rotation to match the game's +X convention.

For the file poser and procedural stance/locomotion. Not a conversion for old baked clips.
Input and output remain separate files; do not distribute raw models outside the game.
"""

import argparse
import json
import math
import re
from pathlib import Path
import struct

JSON = 0x4E4F534A
BIN = 0x004E4942


def names():
    table = {
        'Hips': 'pelvis', 'Spine': 'spine_01', 'Spine1': 'spine_02',
        'Spine2': 'spine_03', 'Neck': 'neck_01', 'Head': 'Head',
    }
    for label, side in (('Left', 'l'), ('Right', 'r')):
        for source, target in (
            ('Shoulder', 'clavicle'), ('Arm', 'upperarm'), ('ForeArm', 'lowerarm'),
            ('Hand', 'hand'), ('UpLeg', 'thigh'), ('Leg', 'calf'), ('Foot', 'foot'),
            ('ToeBase', 'ball'),
        ):
            table[label + source] = f'{target}_{side}'
        for finger in ('Thumb', 'Index', 'Middle', 'Ring', 'Pinky'):
            for joint in (1, 2, 3):
                table[f'{label}Hand{finger}{joint}'] = f'{finger.lower()}_0{joint}_{side}'
    return table


def unpack(source):
    if len(source) < 20:
        raise ValueError('Not a GLB')
    magic, version, length = struct.unpack_from('<4sII', source)
    if magic != b'glTF' or version != 2 or length != len(source):
        raise ValueError('Expected a complete glTF 2.0 GLB')
    chunks = []
    offset = 12
    while offset < length:
        size, kind = struct.unpack_from('<II', source, offset)
        offset += 8
        if size % 4 or offset + size > length:
            raise ValueError('Invalid GLB chunk')
        chunks.append((kind, source[offset:offset + size]))
        offset += size
    if [kind for kind, _ in chunks] != [JSON, BIN]:
        raise ValueError('Expected a self-contained JSON/BIN GLB')
    return json.loads(chunks[0][1]), chunks[1][1]


def pack(doc, binary):
    raw = json.dumps(doc, separators=(',', ':'), ensure_ascii=False).encode()
    raw += b' ' * (-len(raw) % 4)
    return (
        struct.pack('<4sII', b'glTF', 2, 28 + len(raw) + len(binary))
        + struct.pack('<II', len(raw), JSON) + raw
        + struct.pack('<II', len(binary), BIN) + binary
    )


def valid_index(value, entries):
    return type(value) is int and 0 <= value < len(entries)


def validate_embedded(doc, binary):
    buffers = doc.get('buffers', [])
    if len(buffers) != 1 or 'uri' in buffers[0]:
        raise ValueError('Expected one embedded BIN buffer (no resource URI)')
    size = buffers[0].get('byteLength')
    if type(size) is not int or not 0 < size <= len(binary) <= size + 3:
        raise ValueError('Invalid embedded BIN buffer length')
    views = doc.get('bufferViews', [])
    for view in views:
        offset, length = view.get('byteOffset', 0), view.get('byteLength')
        if (not valid_index(view.get('buffer'), buffers) or type(offset) is not int
                or type(length) is not int or offset < 0 or length <= 0
                or offset + length > size):
            raise ValueError('Invalid embedded bufferView')
    for image in doc.get('images', []):
        if 'uri' in image or not valid_index(image.get('bufferView'), views):
            raise ValueError('Expected embedded image bufferView (no resource URI)')


def loader_name(name):
    # The Three GLTFLoader sanitizes track-binding characters before assigning unique names.
    return re.sub(r'[\[\].:/]', '', re.sub(r'\s', '_', name))


def adapt(source):
    doc, binary = unpack(source)
    validate_embedded(doc, binary)
    if doc.get('animations'):
        raise ValueError('Use the model-only source, not animated clips')
    if len(doc.get('skins', [])) != 1 or len(doc.get('scenes', [])) != 1:
        raise ValueError('Expected one Mixamo skin and one source scene')
    nodes = doc['nodes']
    scene = doc['scenes'][0]
    joints = doc['skins'][0]['joints']
    table = names()
    found = {}
    for i in joints:
        if not valid_index(i, nodes):
            raise ValueError(f'Invalid skin joint index: {i}')
        original = nodes[i].get('name', '').split(':')[-1]
        if original not in table or original in found:
            raise ValueError(f'Unexpected or duplicate Mixamo joint: {original}')
        found[original] = i
    if found.keys() != table.keys():
        raise ValueError('Missing Mixamo joints: ' + ', '.join(sorted(table.keys() - found.keys())))
    aliases = set(table.values())
    joint_indices = set(found.values())
    others = [node for i, node in enumerate(nodes) if i not in joint_indices]
    # Mesh/camera/light names also participate in Three's global unique-name assignment.
    for key in ('meshes', 'cameras', 'scenes'):
        others.extend(doc.get(key, []))
    others.extend(doc.get('extensions', {}).get('KHR_lights_punctual', {}).get('lights', []))
    for other in others:
        if loader_name(other.get('name', '')) in aliases:
            raise ValueError(f'Poser alias collision: {other["name"]}')
    for original, i in found.items():
        nodes[i]['name'] = table[original]
    if not scene.get('nodes'):
        raise ValueError('Empty scene')
    # Keep every original scene root and inverse bind matrix; rotating the whole scene transforms
    # mesh and bones together, never applying the rotation to their local bind transforms.
    roots = scene['nodes']
    scene['nodes'] = [len(nodes)]
    nodes.append({
        'name': 'OpenGame +X facing',
        'rotation': [0, math.sqrt(0.5), 0, math.sqrt(0.5)],
        'children': roots,
    })
    return pack(doc, binary)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--src', required=True, type=Path)
    parser.add_argument('--out', required=True, type=Path)
    args = parser.parse_args()
    if args.src.resolve() == args.out.resolve():
        parser.error('Use a new output file; do not overwrite the source')
    output = adapt(args.src.read_bytes())
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_bytes(output)
    print(f'Wrote {args.out} ({len(output)} bytes; original BIN unchanged)')


if __name__ == '__main__':
    main()
