# Blender move pipeline

Wrestling moves are made as key poses in Blender and rendered as 16-bit sprites. Not in the game yet: this is the
pipeline (December 26-27, 2026; issue #244). Blender 5.3 is at `blender` on the owner's machine.

| File                                                   | What it does                                                                                                                                                        |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `build_scene.py`                                       | Builds `wrestlers.blend`: two Quaternius wrestlers (CC0, `assets/3d/quaternius/`) in our palette, all 44 Quaternius animations baked on as actions, the game camera |
| `style.json`                                           | Palette ramps (A red gear, B blue gear and darker skin), bulk, camera, render size                                                                                  |
| `posing.py`                                            | Helpers for writing moves: `place`, `bend`, `aim`, `plant`, `surface_target`, `grip_point` (IK to the skin, with an elbow direction), `rest_on_mat`, `key`          |
| `moves/snap_suplex.py`                                 | The snap suplex, driven by Astra's keyframe table (`docs/moves/snap_suplex.md`)                                                                                     |
| `moves/snap_suplex.rules.json`                         | What the validator checks for that move: airborne phases, feet on the mat, grips, allowed overlaps, first impact                                                    |
| `render.sh`                                            | Renders a move to sprites, `move.gif` and `strip.png`; with `--rules`, validates and marks failing frames                                                           |
| `proxies.py`, `rules.py`, `validate.py`, `annotate.py` | The validator. Body shapes are tubes per part; the upper back and the chest run shoulder to shoulder (a chest is wide but shallow), the head starts at the skull |
| `tests/run.sh`                                         | Validator self-test: each rule must catch a deliberately broken fixture and pass a legitimate one                                                                   |

```sh
blender -b -P tools/blender/build_scene.py                                   # rebuild the scene (35 s)
blender -b tools/blender/wrestlers.blend -P tools/blender/moves/snap_suplex.py   # write the move into it
tools/blender/render.sh --out /tmp/suplex --move moves/snap_suplex.json         # build, render, validate
tools/blender/tests/equivalence.sh                                            # specs still build what they built
tools/blender/tests/run.sh                                                    # 9/9 fixtures must behave
python3 -m unittest discover -s tools/blender/tests -p 'test_*.py'            # rules engine, no Blender (CI runs it)
```

`render.sh` exits 0 when the move renders (and validates), 3 when validation fails (the GIF, `validation.json` and
the marked frames are still written), and anything else when Blender fails. Render and validation run in one Blender
session on the same scene and frames.

Passing the validator means the move is physically consistent. It does not mean it looks right: always watch
the GIF too.

## Writing a new move

1. Get a move sheet from Astra: the master keyframe table, the contacts and grip schedule, and the failure list
   (sections 10, 11 and 14 of its format). Save it in `docs/moves/`.
2. Copy `moves/snap_suplex.py` and change the table. Grip the skin with `surface_target`, never a bone's middle.
3. Write `moves/<move>.rules.json`, render with `--rules`, fix every error, review the GIF.

## Moves so far

| Move | Family | State |
|---|---|---|
| Snap suplex | suplex | Owner approved the look (v5). Validator: 3 errors in the clinch, grips need tuning (#246) |
| Vertical suplex | suplex | Built from Astra's sheet. Validator: the clinch overlaps (as the snap suplex) and a 4 cm foot lift in the deepest squat. Evidence: `docs/evidence/blender/vertical_suplex_v1*` |

Astra's sheets for one base move per family are in `docs/moves/` (written December 27 through the Codex CLI). Only
the suplex family has a builder so far.
