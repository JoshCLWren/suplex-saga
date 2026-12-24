"""Builds site/faces.js from the painted face sheet: magenta cleared, inlined as a data URI.

usage: python3 -I trial3d/pack_faces.py
"""
import base64, subprocess
from pathlib import Path

here = Path(__file__).resolve().parent
sheet = here.parent / 'assets' / 'sprites' / 'parts' / 'faces.png'
webp = subprocess.run(['convert', str(sheet), '-alpha', 'set', '-fuzz', '28%', '-transparent', '#FF00FF',
                       '-resize', '1536x768', '-quality', '92', 'webp:-'], check=True, capture_output=True).stdout
(here / 'site' / 'faces.js').write_text(f'window.FACE_SHEET="data:image/webp;base64,{base64.b64encode(webp).decode()}";\n')
