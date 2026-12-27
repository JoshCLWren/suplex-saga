#!/usr/bin/env bash
# Validator self-test: each rule must catch its broken fixture and pass its legitimate one.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
tmp="$(mktemp -d)"; cp "$here/../wrestlers.blend" "$tmp/fixtures.blend"
trap 'rm -rf "$tmp"' EXIT
blender -b "$tmp/fixtures.blend" --python-exit-code 1 -P "$here/channel_poses.py"
blender -b "$tmp/fixtures.blend" --python-exit-code 1 -P "$here/fixtures.py" 2>&1 | grep -E "^(FIXTURE|    legit)|Error|Traceback|line [0-9]+" ; exit "${PIPESTATUS[0]}"
