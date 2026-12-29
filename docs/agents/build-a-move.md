# Build a Blender move (runbook for any agent)

> **Stopped (owner, December 29).** Do not start a new Blender move. Moves are becoming typed move files
> (`docs/plan-move-editor.md`, #622); finished Blender moves are converted by #618. This runbook is for reference.

For Codex, Claude or any other agent picking up a `blender-move` issue. Read `AGENTS.md` first, then
`tools/blender/README.md` (commands, families, spec format). Do one move per issue and one pull request per move.

## Who does what

| Step                                      | Who         | How                                                                                    |
| ----------------------------------------- | ----------- | -------------------------------------------------------------------------------------- |
| Sheet (the move's anatomy and timing)     | Astra       | ask Dot (Astra 6.2) in its Firefox tab: `ff-tab ^Dot paste ...`                        |
| Sheet numbers (`moves/<move>.sheet.json`) | implementer | translate Astra's table into the family's sheet format; copy a sibling move's sheet    |
| Build                                     | implementer | run the family builder, then `render.sh` (below)                                       |
| Review                                    | Astra       | push the frame sheet, ask Dot for the review; apply fixes; repeat until 7+/10          |
| Gate                                      | implementer | `tools/blender/check_move.sh <move> vN` must print `GATE PASS`                         |
| Look                                      | owner       | GIF in the pull request; the owner judges by eye                                       |

A move in an existing family is implementer work. A move that needs something its family builder cannot do (a new
step type, a new validator rule, a prop, a new family) is `lane:shared`: stop, comment on the issue what is
missing, and take another issue.

## Steps

Astra runs in Dot (owner, Dec 27): routine sheets and reviews go to Dot in its Firefox tab (`~/.local/bin/ff-tab ^Dot`),
with the frame sheet pushed so Dot can open it. `tools/agents/astra.sh` (Codex CLI, gpt-6.3-astra, low effort) is for
very hard 3D problems only.

```sh
# 1. Sheet (skip if docs/moves/<move>.md exists)
tools/agents/astra.sh sheet german_suplex "suplexes from behind"
# 2. Numbers: write tools/blender/moves/<move>.sheet.json from the sheet (copy a sibling's layout) and
#    tools/blender/moves/<move>.rules.json (copy a sibling's; set windows from the sheet's contacts and impact).
# 3. Build into a COPY of the scene, never wrestlers.blend itself:
cp tools/blender/wrestlers.blend /tmp/m.blend
blender -b /tmp/m.blend --python-exit-code 1 -P tools/blender/families/<family>.py -- moves/<move>.sheet.json
# 4. Render, validate, frame sheet:
tools/blender/render.sh --out /tmp/<move> --move moves/<move>.json
uv run --quiet tools/blender/frame_sheet.py /tmp/<move> /tmp/<move>/frames.png --count 18
# 5. Review with Astra, apply its fixes to the sheet.json, rebuild (3-5) until it scores 7+ and validates.
# 6. Baseline, then the gate:
tools/blender/tests/equivalence.sh --update     # only creates/refreshes baselines; commit only yours
tools/blender/check_move.sh <move> v1
# 7. Add or refresh <move>'s entry in tools/blender/positions.json (see below).
pnpm check
```

## Move chain catalog

Each move PR also updates `tools/blender/positions.json` for `tools/move-chain/` (#490). Add the move ID, its
`start` and `end` states (A and B body poses plus their relative relationship), the approved clip's integer
`version`, and `clip` (`docs/evidence/blender/<move>_vN.gif`). Read the first and final compiled keys and watch
the corresponding first and final frames rather than guessing. If the move is an unrendered draft with only
sheet/rules files, use `version: null` and omit `clip`. On a revision, update the existing entry to the new approved
GIF and verify its actual endpoints. Preserve all other moves' rows when syncing from main. The
`tests/move-chain.test.ts` test checks catalog coverage and clip validity; `pnpm check` must pass. Rebuilding an
existing move also changes its version, so cut its pieces again in `tools/move-chain/pieces.json` at the new
version; `pnpm check` fails until `pieces.json` matches `tools/blender/positions.json`.

## Rules

- Never loosen a rule to make a move pass. Grapple overlaps are capped only with `cap_overlaps.py` inside a
  `lockup` window, after the GIF looks right (#246).
- Never change another move's spec, sheet, rules or baseline. If `equivalence.sh` fails for a move you did not
  touch, you changed shared code: undo it or make it a `lane:shared` issue.
- Shared code (`posing.py`, `movespec.py`, `rules.py`, `proxies.py`, `families/common.py`) is `lane:shared` (the local Codex CLI on Astra 6.3, started by main).
- Commit the sheet, sheet.json, rules, spec, baseline, Astra's review and the GIF and frame sheet from the gate.
- Release per `.claude/skills/ship-release/SKILL.md`: patch version bump, PR with `Refs #<issue>`, merge with
  `--match-head-commit`, tag.
- Men and women never fight; every wrestler is male.
