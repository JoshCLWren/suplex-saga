# Blender move pipeline

Wrestling moves are made as key poses in Blender and rendered as 16-bit sprites. Not in the game yet: this is the
pipeline (December 26-27, 2026; issues #244, #246, #250). Blender 5.3 is at `blender` on the owner's machine.

How a move is made:

1. **Astra writes the sheet** (`docs/moves/<move>.md`): keyframe table, grips, contacts, first impact, failures. Run
   through the Codex CLI at low effort, read-only (see "Asking Astra" below).
2. **Its numbers go in a sheet file** (`moves/<move>.sheet.json`).
3. **A family builder turns the sheet into a move spec** (`families/<family>.py` -> `moves/<move>.json`): ordered pose
   steps per key, grips and timing.
4. **`render.sh --move` builds, renders and validates** in one Blender run. Fix every error, then watch the GIF.
5. **Astra reviews the frames** (`frame_sheet.py`, then Codex with the image); its fixes go back into the sheet.

| File                                                   | What it does                                                                                                   |
| ------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------- |
| `build_scene.py`                                       | Builds `wrestlers.blend`: two Quaternius wrestlers (CC0, `assets/3d/quaternius/`) in our palette, the camera   |
| `style.json`                                           | Palette ramps (A red gear, B blue gear and darker skin), bulk, camera, render size                             |
| `posing.py`                                            | Posing steps (`place`, `bend`, `aim`, `plant`, `rest_on_mat`, bone-to-point), grips, keys; records steps       |
| `families/common.py`, `families/slam.py`               | Shared timing and recording; the slam family (A stays standing, turns B over in front of him) |
| `families/strike.py` | The strike family: staggered stances; the striking arm as angles (jab) or as a hand path placed by a two-bone arm solver (chop); optionally A's feet and pelvis from the sheet, so he can walk in (#258); B stands where the blow lands and recoils. Optional channels (#267, #268, #269): `A lean`, `A rear heel up`/`A rear heel out` (rear foot pivots on its ball), per-row elbow `pole fwd/up/near`, `B chest`, and `hand_shape: elbow`; the header of `strike.py` defines them |
| `families/drop.py` | The drop family: B lies face up, A jumps from B's far side and lands on him (elbow drop, not ready: #261) |
| `families/suplex.py`                                   | The suplex family: a sheet (Astra's table, grips, timing, five phase moments) -> its move spec                 |
| `moves/<move>.sheet.json`                              | Astra's numbers for a move, plus family settings (`flight_fold`, `foot_follow`, grip `setup`)                  |
| `moves/<move>.json`                                    | The move spec (generated). Format in `movespec.py`; `extends` lets a move build on another                     |
| `moves/<move>.rules.json`                              | What the validator checks for that move: airborne phases, feet, grips, allowed overlaps, first impact          |
| `movespec.py`                                          | Builds a move spec into the scene                                                                              |
| `render.sh`                                            | Renders a move to sprites, `move.gif` and `strip.png`; with `--move` or `--rules`, validates and marks frames  |
| `proxies.py`, `rules.py`, `validate.py`, `annotate.py` | The validator: tubes per body part (upper back and chest run shoulder to shoulder; the head is the skull)      |
| `tune_grip.py`                                         | Searches where a grip should hold so the arm touches without sinking; suggests a sheet offset                  |
| `frame_sheet.py`                                       | A labelled sheet of chosen frames, cropped to the wrestlers, for reviews                                       |
| `pose_dump.py`, `tests/equivalence.sh`                 | Every bone, every frame; each move must match its stored baseline in `tests/baselines/` within 0.1 mm          |
| `cap_overlaps.py` | Caps grapple overlaps at the approved pose inside the rules' `lockup` window (#246); deeper, or outside it, still fails |
| `tests/builder_replay.sh` | Each family builder is run again: the committed spec must be what it writes now, and the replay from JSON must pose every bone as the builder did |
| `tests/run.sh`, `tests/test_rules.py`                  | Validator self-tests: Blender fixtures (9) and rules tests on synthetic moves (25, run in CI)                   |

```sh
blender -b -P tools/blender/build_scene.py                                         # rebuild the scene (35 s)
blender -b tools/blender/wrestlers.blend -P tools/blender/families/suplex.py -- moves/snap_suplex.sheet.json
tools/blender/render.sh --out /tmp/suplex --move moves/snap_suplex.json              # build, render, validate
uv run tools/blender/frame_sheet.py /tmp/suplex /tmp/suplex/frames.png               # frames for a review
tools/blender/tests/equivalence.sh                                                  # moves still build what they built
tools/blender/tests/builder_replay.sh [move ...]                                    # spec is current; replay = build (slow)
tools/blender/tests/run.sh                                                          # 9/9 fixtures must behave
python3 -m unittest discover -s tools/blender/tests -p 'test_*.py'                  # rules tests (CI runs them)
```

Run the family builder on a copy of `wrestlers.blend` (it saves the file). `render.sh` exits 0 when the move renders
and validates, 3 when validation fails (the GIF, `validation.json` and the marked frames are still written), and
anything else when Blender fails. When a move changes on purpose, refresh its baseline with
`tests/equivalence.sh --update` and say so in the commit.

Passing the validator means the move is physically consistent. It does not mean it looks right: always watch the GIF.

## Asking Astra

```sh
codex exec --skip-git-repo-check -c model_reasoning_effort=low --sandbox read-only \
  -C /mnt/extra/josh/code/suplex-saga [-i frames.png] -o answer.md "<prompt>"
```

Point it at its earlier sheets in `docs/moves/` for the format. Reviews go in `docs/moves/reviews/`.

## Moves so far

| Move            | Family | State                                                                                                   |
| --------------- | ------ | ------------------------------------------------------------------------------------------------------- |
| Snap suplex     | suplex | Owner approved the look (v5). Validator: 3 errors, the clinch overlaps (#246)                           |
| Vertical suplex | suplex | Astra's reviews: 7.5 then 8.5/10, both applied. Validator: only the clinch overlaps (#246). `docs/evidence/blender/` |
| Body slam | slam | Astra's reviews: 7.5, then 8.5 after its fixes; second round applied (v3). Validator: grips sink into the bodies (the same call as #246). `docs/evidence/blender/` |
| Quick jab | strike | Astra's review: 8/10; its fixes applied (v2). Passes the validator with no errors. `docs/evidence/blender/` |
| Knife-edge chop | strike | Astra's review: 6.5/10, its fixes applied (v2). Passes the validator. Side-on, the sweep reads mostly as depth. |

Astra's sheets for one base move per other family are in `docs/moves/`. The suplex, slam and strike families have builders (#250).
