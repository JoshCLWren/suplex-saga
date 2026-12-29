"""Shrinks converted characters so the whole pool fits on the claude.ai game page (256 MiB a version).

Run: python3 tools/roster/shrink.py --src /path/to/roster --out assets/3d/men [--jobs 6]

Each texture is cut to 512 px and the mesh to under half its triangles, which takes a character from about
700 KB to about 300 KB with no difference to see at phone size. Needs gltf-transform on PATH or in
GLTF_TRANSFORM (npm i @gltf-transform/cli). Only the characters in src/data/openPool.json are built.
"""

import argparse
import concurrent.futures
import json
import os
import shutil
import subprocess
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
TOOL = os.environ.get('GLTF_TRANSFORM', 'gltf-transform')
STEPS = [
    ['resize', '--width', '512', '--height', '512'],
    ['weld'],
    ['simplify', '--ratio', '0.45', '--error', '0.002'],
    ['draco', '--quantize-position', '12', '--quantize-normal', '8', '--quantize-texcoord', '10'],
]


def shrink(source, target):
    with tempfile.TemporaryDirectory(prefix='shrink_') as tmp:
        current = source
        for i, (command, *options) in enumerate(STEPS):
            step = os.path.join(tmp, f'{i}.glb')
            run = subprocess.run([TOOL, command, current, step, *options], capture_output=True, text=True)
            if run.returncode or not os.path.exists(step):
                return f'{os.path.basename(source)}: {command} failed: {run.stderr[-300:]}'
            current = step
        shutil.move(current, target)
    return None


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--src', required=True)
    ap.add_argument('--out', required=True)
    ap.add_argument('--jobs', type=int, default=6)
    args = ap.parse_args()
    os.makedirs(args.out, exist_ok=True)
    with open(os.path.join(HERE, '..', '..', 'src', 'data', 'openPool.json')) as f:
        ids = [row[0] for row in json.load(f)]

    def work(man):
        return shrink(os.path.join(args.src, f'{man}.glb'), os.path.join(args.out, f'{man}.glb'))

    with concurrent.futures.ThreadPoolExecutor(args.jobs) as pool:
        failed = [error for error in pool.map(work, ids) if error]
    size = sum(os.path.getsize(os.path.join(args.out, f'{man}.glb')) for man in ids
               if os.path.exists(os.path.join(args.out, f'{man}.glb')))
    print(f'built {len(ids) - len(failed)}/{len(ids)}, {size / 2**20:.1f} MiB')
    for error in failed:
        print(error)


if __name__ == '__main__':
    main()
