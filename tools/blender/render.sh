#!/usr/bin/env bash
# Render a move to sprites. Example: tools/blender/render.sh --a Punch_Jab --b Hit_Head --out /tmp/jab
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
out=""; rules=""; args=()
while (($#)); do
  case "$1" in
    --rules) rules="$2"; shift 2 ;;
    *) args+=("$1"); shift ;;
  esac
done
for ((i = 0; i < ${#args[@]}; i++)); do [[ "${args[i]}" == --out ]] && out="${args[i + 1]}"; done
[[ -n "$out" ]] || { echo "usage: render.sh --out DIR [--rules moves/X.rules.json] [--a ACTION] [--b ACTION] [--step N] [--start F] [--end F]" >&2; exit 2; }
blend="${BLEND:-$here/wrestlers.blend}"
blender -b "$blend" -P "$here/render_move.py" -- "${args[@]}" 2>&1 | grep -E "RENDERED|no action|Error|Traceback" || true
uv run --quiet "$here/sprites.py" "$out"
if [[ -n "$rules" ]]; then
  blender -b "$blend" -P "$here/validate.py" -- --rules "$rules" --out "$out" 2>&1 | grep -E "^(VALIDATION|  (ERROR|WARNING))|Error|Traceback" || true
  uv run --quiet "$here/annotate.py" "$out"
fi
