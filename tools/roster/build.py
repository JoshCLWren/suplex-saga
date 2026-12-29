"""Downloads every OpenGame character and fits each one to the match skeleton. Safe to rerun.

Run: python3 tools/roster/build.py --out /path/to/roster [--jobs 5] [--limit N]

With --style REGEX only characters whose art style matches are built. With --clips DIR each one is also
rendered doing a move (move_clip.py) against --partner.

Writes <out>/<id>.glb for each character and <out>/roster.json (name, style, body, roles, themes).
The download is deleted once converted. Failures are listed in <out>/failed.txt and retried next run.
"""

import argparse
import concurrent.futures
import json
import os
import re
import subprocess
import tempfile
import urllib.request

API = 'https://characters.opengame.io'
HERE = os.path.dirname(os.path.abspath(__file__))
CONVERT = os.path.join(HERE, '..', 'blender', 'convert_opengame.py')
CLIP = os.path.join(HERE, 'move_clip.py')


def get(url):
    request = urllib.request.Request(url, headers={'User-Agent': 'generic-client/1.0'})
    with urllib.request.urlopen(request, timeout=300) as response:
        return response.read()


def clip(man, out, clips, partners):
    target = os.path.join(clips, man['id'] + '.webp')
    if os.path.exists(target):
        return None
    model = os.path.join(out, man['id'] + '.glb')
    partner = next(p for p in partners if p != model)
    run = subprocess.run(['blender', '-b', '--factory-startup', '-P', CLIP, '--', model, partner, target],
                         capture_output=True, text=True, timeout=900)
    return None if os.path.exists(target) else f"{man['id']}: clip failed: {run.stdout[-300:]}"


def build(man, out):
    target = os.path.join(out, man['id'] + '.glb')
    if os.path.exists(target):
        return None
    try:
        record = json.loads(get(f"{API}/v1/characters/{man['id']}"))
        url = record.get('character', record)['small']['glb']
        if not url.startswith(API + '/'):
            return f"{man['id']}: unexpected download address"
        with tempfile.TemporaryDirectory(prefix='roster_') as tmp:
            source = os.path.join(tmp, 'in.glb')
            with open(source, 'wb') as f:
                f.write(get(url))
            part = os.path.join(tmp, 'out.glb')
            run = subprocess.run(
                ['blender', '-b', '--factory-startup', '-P', CONVERT, '--', '--src', source, '--out', part],
                capture_output=True, text=True, timeout=900,
            )
            if not os.path.exists(part):
                lines = [x for x in (run.stdout + run.stderr).splitlines() if 'Error' in x]
                return f"{man['id']}: {lines[-1] if lines else 'conversion failed'}"
            subprocess.run(['mv', part, target], check=True)
    except Exception as error:  # one bad character must not stop the other two thousand
        return f"{man['id']}: {error}"
    return None


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--out', required=True)
    ap.add_argument('--jobs', type=int, default=5)
    ap.add_argument('--limit', type=int)
    ap.add_argument('--style')
    ap.add_argument('--clips')
    ap.add_argument('--partner', nargs=2, help='two fitted .glb files; the second stands in when a man meets himself')
    args = ap.parse_args()
    os.makedirs(args.out, exist_ok=True)
    catalogue = json.loads(get(f'{API}/catalogue.json'))['characters']
    roster = [
        {'id': c['i'], 'name': c['n'], 'styles': c['s'], 'genres': c['g'], 'roles': c['r'], 'body': c['b'],
         'themes': c['t']}
        for c in catalogue
        if not args.style or re.search(args.style, ' '.join(c['s']), re.I)
    ]
    roster = sorted(roster, key=lambda man: man['name'])[: args.limit]
    with open(os.path.join(args.out, 'roster.json'), 'w') as f:
        json.dump(roster, f, separators=(',', ':'))
    if args.clips:
        os.makedirs(args.clips, exist_ok=True)

    def work(man):
        error = build(man, args.out)
        return error or (clip(man, args.out, args.clips, args.partner) if args.clips else None)

    failed = []
    with concurrent.futures.ThreadPoolExecutor(args.jobs) as pool:
        for done, error in enumerate(pool.map(work, roster), 1):
            if error:
                failed.append(error)
            if done % 25 == 0 or done == len(roster):
                print(f'{done}/{len(roster)} failed={len(failed)}', flush=True)
    with open(os.path.join(args.out, 'failed.txt'), 'w') as f:
        f.write('\n'.join(failed))


if __name__ == '__main__':
    main()
