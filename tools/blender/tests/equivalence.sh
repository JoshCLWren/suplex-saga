#!/usr/bin/env bash
# Every move spec (moves/*.json), built from its JSON alone into a scene without it, must match its stored pose baseline
# (every bone, every frame, within 0.1 mm). Refresh a baseline only when a move is changed on purpose:
#   tools/blender/tests/equivalence.sh --update
set -uo pipefail
here="$(cd "$(dirname "$0")" && pwd)"; bl="$here/.."
tmp="$(mktemp -d)"; trap 'rm -rf "$tmp"' EXIT
status=0
for spec in "$bl"/moves/*.json; do
  move="$(basename "$spec" .json)"
  [[ "$move" == *.sheet || "$move" == *.rules ]] && continue
  base="$here/baselines/$move.pose.json.gz"
  if [[ ! -f "$base" && "${1:-}" != --update ]]; then
    echo "FAIL $move: no baseline (tools/blender/tests/equivalence.sh --update to create it)"; status=1; continue
  fi
  cp "$bl/wrestlers.blend" "$tmp/$move.blend"
  blender -b "$tmp/$move.blend" --python-exit-code 1 --python-expr "
import json, sys
sys.path.insert(0, '$bl')
import bpy, movespec, pose_dump
spec = movespec.load('moves/$move.json')
for n in spec['actions'].values():
    if bpy.data.actions.get(n): bpy.data.actions.remove(bpy.data.actions[n])
movespec.build(spec)
pose_dump.dump('$tmp/$move.json')
" > "$tmp/$move.log" 2>&1 || { echo "FAIL $move: Blender error (see below)"; tail -20 "$tmp/$move.log"; status=1; continue; }
  if [[ "${1:-}" == --update ]]; then
    gzip -9 -n -c "$tmp/$move.json" > "$base"; echo "UPDATED $move baseline"
  else
    printf '%s: ' "$move"; python3 "$bl/pose_dump.py" --compare "$base" "$tmp/$move.json" || status=1
  fi
done
exit $status
