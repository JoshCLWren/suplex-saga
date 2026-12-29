"""Packs the shrunk characters four to a file, for the claude.ai page's limit of 512 files a version.

Run after shrink.py, and again whenever src/data/openPool.json changes:
python3 tools/roster/pack.py

Reads assets/3d/men/<id>.glb and writes assets/3d/packs/men<n>.bin: a 4-byte header length, a JSON list of
[id, size], then the files. src/scenes/three/menPacks.ts reads them.
"""

import json
import os
import struct

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
PER_PACK = 4  # MEN_PER_PACK in menPacks.ts


def main():
    with open(os.path.join(ROOT, 'src', 'data', 'openPool.json')) as f:
        ids = [row[0] for row in json.load(f)]
    out = os.path.join(ROOT, 'assets', '3d', 'packs')
    os.makedirs(out, exist_ok=True)
    for n, start in enumerate(range(0, len(ids), PER_PACK)):
        files = []
        for man in ids[start:start + PER_PACK]:
            with open(os.path.join(ROOT, 'assets', '3d', 'men', f'{man}.glb'), 'rb') as f:
                files.append((man, f.read()))
        head = json.dumps([[man, len(data)] for man, data in files]).encode()
        with open(os.path.join(out, f'men{n}.bin'), 'wb') as f:
            f.write(struct.pack('<I', len(head)) + head + b''.join(data for _, data in files))
    print(f'{len(ids)} men in {n + 1} packs')


if __name__ == '__main__':
    main()
