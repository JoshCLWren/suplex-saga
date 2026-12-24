"""Builds site/assets.js from the CC0 Quaternius "Universal Base Characters[Standard]" download.

usage: python3 -I trial3d/pack.py <unzipped folder> trial3d/site/assets.js

Geometry is packed without images. Textures are shrunk with ImageMagick, the painted shorts are
covered with skin (the game paints its own gear), and everything is inlined so the page fetches nothing.
"""
import base64, json, struct, subprocess, sys, tempfile
from pathlib import Path

root, out = Path(sys.argv[1]), Path(sys.argv[2])
base = root / 'Base Characters' / 'Godot - UE'
hair = root / 'Hairstyles' / 'Rigged to Head Bone' / 'glTF (Godot -Unreal)'
models = {'body': base / 'Superhero_Male_FullBody.gltf'}
for key, name in [('parted', 'Hair_SimpleParted'), ('long', 'Hair_Long'), ('buzzed', 'Hair_Buzzed'),
                  ('buns', 'Hair_Buns'), ('cropped', 'Hair_BuzzedFemale'), ('beard', 'Hair_Beard')]:
    models[key] = hair / f'{name}.gltf'


def glb(path: Path) -> bytes:
    doc = json.loads(path.read_text())
    blob = (path.parent / doc['buffers'][0]['uri']).read_bytes()
    for key in ('images', 'textures', 'samplers'):
        doc.pop(key, None)
    doc['materials'] = [{'name': m.get('name', '')} for m in doc.get('materials', [])]
    doc['buffers'] = [{'byteLength': len(blob)}]
    text = json.dumps(doc, separators=(',', ':')).encode()
    text += b' ' * (-len(text) % 4)
    blob += b'\0' * (-len(blob) % 4)
    body = struct.pack('<I4s', len(text), b'JSON') + text + struct.pack('<I4s', len(blob), b'BIN\0') + blob
    return struct.pack('<4sII', b'glTF', 2, 12 + len(body)) + body


def magick(*args: str) -> None:
    subprocess.run(['convert', *args], check=True)


def textures(tmp: Path) -> dict[str, Path]:
    made = {key: tmp / f'{key}.webp' for key in ('body', 'body_n', 'eye', 'hair1', 'hair2')}
    skin, mask = str(tmp / 'skin.png'), str(tmp / 'mask.png')
    magick(str(base / 'T_Superhero_Male_Dark.png'), '-resize', '1024x1024', skin)
    # anything nearly black is the painted shorts
    magick(skin, '-fx', 'max(max(u.r,u.g),u.b)<0.36 ? 1 : 0', '-morphology', 'Dilate', 'Disk:3', mask)
    magick(skin, '(', '-clone', '0', '-fill', '#b2714c', '-colorize', '100', ')', '(', mask, '-blur', '0x1.5', ')',
           '-composite', '-quality', '90', str(made['body']))
    for key, name, size, quality in [('body_n', 'T_Superhero_Male_Normal', 1024, 92), ('eye', 'T_Eye_Brown', 256, 90),
                                     ('hair1', 'T_Hair_1_BaseColor', 512, 90), ('hair2', 'T_Hair_2_BaseColor', 512, 90)]:
        magick(str(base / f'{name}.png'), '-resize', f'{size}x{size}', '-quality', str(quality), str(made[key]))
    return made


with tempfile.TemporaryDirectory() as tmp:
    images = {k: 'data:image/webp;base64,' + base64.b64encode(p.read_bytes()).decode() for k, p in textures(Path(tmp)).items()}
packed = {k: base64.b64encode(glb(p)).decode() for k, p in models.items()}
out.write_text(f'window.MODELS={json.dumps(packed)};\nwindow.TEXTURES={json.dumps(images)};\n')
print(f'{out}: {out.stat().st_size // 1024} KiB')
