#!/usr/bin/env bash
# Render a move to sprites and, with --rules, validate the same scene and frames in the same Blender session.
#   tools/blender/render.sh --out /tmp/jab --a Punch_Jab --b Hit_Head
#   tools/blender/render.sh --out /tmp/suplex --move moves/snap_suplex.json   (builds, renders, validates)
# Exit codes: 0 rendered (and valid), 3 validation failed (artifacts still written), anything else a crash.
set -uo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
out=""; rules=""; args=("$@")
for ((i = 0; i < ${#args[@]}; i++)); do
  [[ "${args[i]}" == --out ]] && out="${args[i + 1]}"
  [[ "${args[i]}" == --rules ]] && rules="${args[i + 1]}"
  [[ "${args[i]}" == --move ]] && rules="${rules:-from-spec}"
done
[[ -n "$out" ]] || { echo "usage: render.sh --out DIR [--move moves/X.json] [--rules moves/X.rules.json] [--a ACTION] [--b ACTION] [--step N] [--start F] [--end F]" >&2; exit 2; }
mkdir -p "$out"
blend="${BLEND:-$here/wrestlers.blend}"
blender -b "$blend" --python-exit-code 1 -P "$here/render_move.py" -- "${args[@]}" > "$out/blender.log" 2>&1
status=$?
grep -E "^(RENDERED|VALIDATION|  (ERROR|WARNING))|no action|Error|Traceback" "$out/blender.log"
if [[ $status -ne 0 && $status -ne 3 ]]; then
  echo "render.sh: Blender failed (exit $status); full log in $out/blender.log" >&2
  exit "$status"
fi
uv run --quiet "$here/sprites.py" "$out" || exit $?
if [[ -n "$rules" ]]; then
  uv run --quiet "$here/annotate.py" "$out" || exit $?
fi
exit "$status"
