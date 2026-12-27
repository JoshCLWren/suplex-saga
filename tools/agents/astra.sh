#!/usr/bin/env bash
# Ask Astra (gpt-6.3-astra through the Codex CLI, low effort, read-only) for a move sheet or a review.
#   tools/agents/astra.sh sheet  <move> "<family>"            -> docs/moves/<move>.md
#   tools/agents/astra.sh review <move> <frames.png> <vN> ["owner note"] -> docs/moves/reviews/<move>_<vN>.md
# Astra never edits files; this script writes its answer. Logs go to /tmp/astra-<move>.log.
set -uo pipefail
repo="$(cd "$(dirname "$0")/../.." && pwd)"
kind="${1:?sheet|review}"; move="${2:?move}"
run() { # $1 output file, $2 prompt, rest: extra codex args
  local out="$1" prompt="$2"; shift 2
  timeout 900 codex exec --skip-git-repo-check -m gpt-6.3-astra -c model_reasoning_effort=low --sandbox read-only \
    -C "$repo" "$@" -o "$out" "$prompt" </dev/null >"/tmp/astra-$move.log" 2>&1
  local s=$?; [[ $s -eq 0 && -s "$out" ]] || { echo "astra failed ($s); see /tmp/astra-$move.log" >&2; exit 1; }
  echo "wrote $out"
}
case "$kind" in
sheet)
  family="${3:?family description, e.g. 'running strikes'}"
  run "$repo/docs/moves/$move.md" "You are the anatomy and motion consultant for Suplex Saga, a 16-bit pro-wrestling game. Moves are posed in Blender
on two identical heavyweight wrestlers (about 1.85 m): A (red, the attacker) and B (blue, the opponent), seen side-on
with the camera turned about 15 degrees towards the front. Read docs/moves/snap_suplex.md and docs/moves/quick_jabs.md:
your own earlier sheets. If docs/moves/ has the base move of this family, read it too and describe '$move' as changes
to it where you can. Family: $family.

Write the sheet for '$move' (a real wrestling move with this name if it exists; otherwise the move its name describes).
Output only Markdown, with exactly these sections, in the same units as those sheets (60 fps sheet frames, degrees):
1. Summary (3 lines: what makes it read as this move)
2. Master keyframe table: sheet frame, then one column per joint or measure that matters (define each column in one
   line above the table). Include the setup, the hit or throw, the impact, and both men's reaction, ending with A
   recovered and B down or staggered.
3. Contacts: which body parts touch, from when to when, and grips (0..1) if any
4. Impact: which part of B is hit or lands first, and when
5. The failures that would make it look wrong (most important first, at most 8)
Keep it under 110 lines. Do not edit any files." ;;
review)
  img="${3:?frames.png}"; v="${4:?version label, e.g. v1}"; note="${5:-}"
  run "$repo/docs/moves/reviews/${move}_$v.md" "You are the anatomy and motion consultant for Suplex Saga. The attached image is frames of '$move' as built
from your sheet (docs/moves/$move.md; the numbers we used are in tools/blender/moves/$move.sheet.json). Red = A
(attacker), blue = B. Each frame is labelled with its 30 fps frame and the 60 fps sheet frame. Compare with your sheet.
${note:+The owner says: \"$note\". Address that first.}

Reply in Markdown:
1. Score out of 10 and one line on whether it reads as this move.
2. What is working (at most 4 bullets).
3. Fixes, most important first (at most 6). For each: the frames, what is wrong anatomically, and the exact change in
   the sheet's terms (which sheet frames, which column, new values; or a new row), or the distance between the men in cm.
Keep it under 60 lines. Do not edit any files." -i "$img" ;;
*) echo "usage: astra.sh sheet|review ..." >&2; exit 2 ;;
esac
