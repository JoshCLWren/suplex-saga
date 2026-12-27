#!/usr/bin/env bash
# Repaint a 3D key pose in the game's 2D style with OpenAI image generation (Codex, image_generation feature).
#   tools/agents/paint_pose.sh <pose3d.png> <out.png> [previous_painted.png] ["extra note"]
# The style reference is tools/agents/paint_style.png (painted attacker in red, opponent in blue). Pass the previous
# painted key as well so faces, build and scale stay the same across a move. Log: <out>.log
set -uo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
pose="$(realpath "${1:?pose3d.png}")"; out="$(realpath -m "${2:?out.png}")"; prev="${3:-}"; note="${4:-}"
work="$(mktemp -d)"; trap 'rm -rf "$work"' EXIT
uv run --quiet --with pillow python -I -c "
import sys
from PIL import Image
im = Image.open(sys.argv[1]).convert('RGBA')
bg = Image.new('RGBA', im.size, (26, 30, 51, 255)); bg.alpha_composite(im)
bg.convert('RGB').resize((im.width * 3, im.height * 3), Image.NEAREST).save(sys.argv[2])" "$pose" "$work/pose.png"
args=(-i "$work/pose.png" -i "$here/paint_style.png")
extra=""
if [[ -n "$prev" ]]; then args+=(-i "$(realpath "$prev")"); extra="Image 3 is the previous key of the same move, already painted: keep both men's faces, hair, build, colours and size exactly the same as in it."; fi
timeout 900 codex exec --skip-git-repo-check -m gpt-6.3-astra -c model_reasoning_effort=low --sandbox workspace-write \
  -C "$work" "${args[@]}" -o "$work/reply.md" "Image 1 is a rough 3D render of one key pose of a pro-wrestling move, red trunks = the attacker, blue trunks = the opponent.
Image 2 shows the art style of our game: hand-painted 16-bit-style sprites of the same two men on a dark navy background.
$extra
Generate ONE image: exactly the pose, body positions, limb angles, contact points and camera angle of image 1, repainted in
the style of image 2 with image 2's two men (red trunks and headband = attacker, blue trunks with beard = opponent).
Keep each man's position and size in the frame as in image 1. Flat dark navy background (#1a1e33), full bodies, nothing else.
$note
Save it as painted.png in the current directory." </dev/null >"$out.log" 2>&1
[[ -s "$work/painted.png" ]] || { echo "paint failed; see $out.log" >&2; exit 1; }
cp "$work/painted.png" "$out"; echo "wrote $out"
