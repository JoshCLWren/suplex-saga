#!/usr/bin/env bash
# Repaint a 3D key pose in the game's 2D style with OpenAI image generation (Codex, image_generation feature).
#   tools/agents/paint_pose.sh <pose3d.png> <out.png> [previous_painted.png] ["extra note"]
#   tools/agents/paint_pose.sh --solo <A_kNNN.png|B_kNNN.png> <out.png> [previous_painted.png] ["extra note"]
# --solo paints ONE man from a keyposes.py render (A = attacker, B = opponent), headless (the game adds each
# wrestler's own head), on flat magenta, in the same pose and outline.
# The style reference is tools/agents/paint_style.png (painted attacker in red, opponent in blue). Pass the previous
# painted key as well so faces, build and scale stay the same across a move. Log: <out>.log
set -uo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
usage() { sed -n '2,/^[^#]/s/^# \{0,1\}//p' "$0" >&2; exit 2; }
solo=""; bg="26,30,51"
if [[ "${1:-}" == "--solo" ]]; then solo=1; bg="255,0,255"; shift; fi
[[ $# -ge 2 ]] || usage
pose="$(realpath "$1")"; out="$(realpath -m "$2")"; prev="${3:-}"; note="${4:-}"
if [[ -n "$solo" ]]; then
  case "$(basename "$pose")" in
    A_*) man="the attacker (red trunks, boots and wrist tape)" ;;
    B_*) man="the opponent (blue trunks, boots and wrist tape)" ;;
    *) echo "--solo needs a keyposes.py render named A_kNNN.png or B_kNNN.png" >&2; exit 2 ;;
  esac
fi
work="$(mktemp -d)"; trap 'rm -rf "$work"' EXIT
uv run --quiet --with pillow python -I -c "
import sys
from PIL import Image
im = Image.open(sys.argv[1]).convert('RGBA')
bg = Image.new('RGBA', im.size, tuple(map(int, sys.argv[3].split(','))) + (255,)); bg.alpha_composite(im)
bg.convert('RGB').resize((im.width * 3, im.height * 3), Image.NEAREST).save(sys.argv[2])" "$pose" "$work/pose.png" "$bg"
args=(-i "$work/pose.png" -i "$here/paint_style.png")
extra=""
if [[ -n "$prev" ]]; then args+=(-i "$(realpath "$prev")"); extra="Image 3 is the previous key of the same move, already painted: keep both men's faces, hair, build, colours and size exactly the same as in it."; fi
prompt="Image 1 is a rough 3D render of one key pose of a pro-wrestling move, red trunks = the attacker, blue trunks = the opponent.
Image 2 shows the art style of our game: hand-painted 16-bit-style sprites of the same two men on a dark navy background.
$extra
Generate ONE image: exactly the pose, body positions, limb angles, contact points and camera angle of image 1, repainted in
the style of image 2 with image 2's two men (red trunks and headband = attacker, blue trunks with beard = opponent).
Keep each man's position and size in the frame as in image 1. Flat dark navy background (#1a1e33), full bodies, nothing else.
$note
Save it as painted.png in the current directory."
if [[ -n "$solo" ]]; then
  if [[ -n "$prev" ]]; then extra="Image 3 is the previous key of the same man, already painted: keep his build, colours and size exactly the same as in it."; fi
  prompt="Image 1 is a rough 3D render of ONE wrestler in one key pose of a pro-wrestling move, on flat magenta.
Image 2 shows the art style of our game: hand-painted 16-bit-style sprites of two wrestlers. Take the painting style from it,
and paint the man in image 1 as $man. Ignore the other man in image 2 and both men's heads.
$extra
Generate ONE image: this one man only, in exactly the pose, outline, limb angles and camera angle of image 1.
Paint him HEADLESS: the body ends in a clean neck stump where the neck of image 1 meets the head, because the game adds each
wrestler's own head. No head, hair or face anywhere. His arms may be holding a man who is not shown: keep them exactly as
posed, and paint nobody and nothing in them.
Keep his position and size in the frame as in image 1. Flat solid magenta (#FF00FF) background: no floor, no shadow, no text.
$note
Save it as painted.png in the current directory."
fi
timeout 900 codex exec --skip-git-repo-check -m gpt-6.3-astra -c model_reasoning_effort=low --sandbox workspace-write \
  -C "$work" "${args[@]}" -o "$work/reply.md" "$prompt" </dev/null >"$out.log" 2>&1
[[ -s "$work/painted.png" ]] || { echo "paint failed; see $out.log" >&2; exit 1; }
cp "$work/painted.png" "$out"; echo "wrote $out"
