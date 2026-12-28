#!/bin/sh
# Run bake_faces.py under Blender, with a hard 10-minute cap.
set -e
HERE="$(cd "$(dirname "$0")" && pwd)"
exec timeout 600 blender -b -P "$HERE/bake_faces.py" -- "$@"
