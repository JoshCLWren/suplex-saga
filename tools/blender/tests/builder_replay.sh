#!/usr/bin/env bash
# For every move spec made by a family builder: build it again from its sheet, then check that
#   1. the committed spec (moves/<move>.json) is exactly what the builder writes now, and
#   2. the spec replayed from JSON alone poses every bone as the builder did (within 0.1 mm).
# Catches a stale spec and a replay that differs from the build (a step measured against the other man before he
# was posed). Slow: one Blender build and one replay per move.
#   tools/blender/tests/builder_replay.sh [move ...]
set -uo pipefail
here="$(cd "$(dirname "$0")" && pwd)"; bl="$here/.."
tmp="$(mktemp -d)"; trap 'rm -rf "$tmp"' EXIT
status=0
moves=("$@")
if [[ ${#moves[@]} -eq 0 ]]; then
  for spec in "$bl"/moves/*.json; do
    m="$(basename "$spec" .json)"; [[ "$m" == *.sheet || "$m" == *.rules ]] || moves+=("$m")
  done
fi
for move in "${moves[@]}"; do
  family="$(python3 -c "import json; print(json.load(open('$bl/moves/$move.json'))['family'])")"
  [[ -f "$bl/families/$family.py" && -f "$bl/moves/$move.sheet.json" ]] || { echo "SKIP $move: no builder"; continue; }
  mkdir -p "$tmp/$move"
  cp "$bl/wrestlers.blend" "$tmp/$move/built.blend"
  (cd "$bl" && MOVESPEC_OUT="$tmp/$move" blender -b "$tmp/$move/built.blend" --python-exit-code 1 \
    -P "families/$family.py" -- "moves/$move.sheet.json") > "$tmp/$move/build.log" 2>&1 \
    || { echo "FAIL $move: builder error"; tail -20 "$tmp/$move/build.log"; status=1; continue; }
  if ! cmp -s "$tmp/$move/$move.json" "$bl/moves/$move.json"; then
    echo "FAIL $move: moves/$move.json is not what the builder writes now (rebuild it)"; status=1
  fi
  (cd "$bl" && blender -b "$tmp/$move/built.blend" --python-exit-code 1 --python-expr "
import sys; sys.path.insert(0, '.')
import pose_dump; pose_dump.dump('$tmp/$move/built.pose.json')") > "$tmp/$move/dump.log" 2>&1 \
    || { echo "FAIL $move: dump error"; tail -20 "$tmp/$move/dump.log"; status=1; continue; }
  cp "$bl/wrestlers.blend" "$tmp/$move/replay.blend"
  (cd "$bl" && blender -b "$tmp/$move/replay.blend" --python-exit-code 1 --python-expr "
import sys; sys.path.insert(0, '.')
import bpy, movespec, pose_dump
spec = movespec.load('$tmp/$move/$move.json')
for n in spec['actions'].values():
    if bpy.data.actions.get(n): bpy.data.actions.remove(bpy.data.actions[n])
movespec.build(spec)
pose_dump.dump('$tmp/$move/replay.pose.json')") > "$tmp/$move/replay.log" 2>&1 \
    || { echo "FAIL $move: replay error"; tail -20 "$tmp/$move/replay.log"; status=1; continue; }
  printf '%s builder vs replay: ' "$move"
  python3 "$bl/pose_dump.py" --compare "$tmp/$move/built.pose.json" "$tmp/$move/replay.pose.json" || status=1
done
exit $status
