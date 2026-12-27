#!/usr/bin/env bash
# The gate for one move: run it before opening a pull request. Every step must pass; nothing is optional.
#   tools/blender/check_move.sh quick_jabs
# Writes the GIF and frame sheet to docs/evidence/blender/<move>_<version>.{gif,png} for the visual review.
# Exit 0 only when: the sheet builds the committed spec, it renders, the validator passes, the rules exist,
# a pose baseline exists and matches, the builder and replay agree, and the rule unit tests pass.
set -uo pipefail
move="${1:?usage: check_move.sh <move> [evidence-label]}"
label="${2:-latest}"
here="$(cd "$(dirname "$0")" && pwd)"; repo="$(cd "$here/../.." && pwd)"
cd "$here"
fail() { echo "GATE FAIL ($move): $*"; exit 1; }
[[ -f "moves/$move.sheet.json" ]] || fail "no sheet moves/$move.sheet.json"
[[ -f "moves/$move.rules.json" ]] || fail "no rules moves/$move.rules.json"
[[ -f "moves/$move.json" ]] || fail "no spec moves/$move.json (run the family builder)"
[[ -f "tests/baselines/$move.pose.json.gz" ]] || fail "no baseline (tests/equivalence.sh --update, after the owner approves the look)"
out="$(mktemp -d)"; trap 'rm -rf "$out"' EXIT
echo "== render + validate"
./render.sh --out "$out" --move "moves/$move.json"; s=$?
[[ $s -eq 0 ]] || fail "render/validate exit $s (3 = validator errors; see $out/validation.json)"
uv run --quiet frame_sheet.py "$out" "$out/frames.png" --count 18 || fail "frame sheet"
mkdir -p "$repo/docs/evidence/blender"
cp "$out/move.gif" "$repo/docs/evidence/blender/${move}_$label.gif"
cp "$out/frames.png" "$repo/docs/evidence/blender/${move}_${label}_frames.png"
echo "== builder vs spec vs replay"
tests/builder_replay.sh "$move" || fail "builder_replay"
echo "== pose baselines"
tests/equivalence.sh || fail "equivalence"
echo "== rule unit tests"
python3 -m unittest -q tests.test_rules || fail "unit tests"
find "$here" -name __pycache__ -prune -exec rm -rf {} +
echo "GATE PASS ($move): evidence in docs/evidence/blender/${move}_$label.gif"
