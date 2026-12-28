#!/usr/bin/env bash
# One script, existing doll art only. Python decodes the WebP in sRGB before Blender samples its rig UVs.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
source="$here/../../assets/sprites/doll/faces.webp"
args=()
while (($#)); do
  if [[ "$1" == --source ]]; then source="$2"; shift 2
  else args+=("$1"); shift
  fi
done
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
uv run --quiet --with numpy --with pillow python - "$source" "$tmp/source.npy" <<'PY'
import sys
import numpy as np
from PIL import Image
pixels = np.asarray(Image.open(sys.argv[1]).convert('RGBA'), dtype=np.float32) / 255
np.save(sys.argv[2], pixels, allow_pickle=False)
PY
blender -b --python-exit-code 1 -P "$here/bake_doll_faces.py" -- --pixels "$tmp/source.npy" "${args[@]}"
