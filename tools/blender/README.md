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
| `builds.py`                                            | Builds the four body shapes (lean, average, heavyweight, giant) on one skeleton and renders `docs/evidence/builds/` |
| `style.json`                                           | Palette ramps (A red gear, B blue gear and darker skin), bulk, camera, render size                             |
| `posing.py`                                            | Posing steps (`place`, `bend`, `aim`, `plant`, `rest_on_mat`, bone-to-point), grips, keys; records steps       |
| `families/common.py`, `families/slam.py`               | Shared timing and recording; the slam family (A stays standing, turns B over in front of him) |
| `families/strike.py` | The strike family: staggered stances; the striking arm as angles (jab) or as a hand path placed by a two-bone arm solver (chop); optionally A's feet and pelvis from the sheet, so he can walk in (#258); B stands where the blow lands and recoils. Optional channels (#267, #268, #269): `A lean`, `A rear heel up`/`A rear heel out` (rear foot pivots on its ball), per-row elbow `pole fwd/up/near`, `B chest`, and `hand_shape: elbow`; the header of `strike.py` defines them. For kicks and headbutts see below. |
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
| `wrap_paint.py` | Renders the four-view grey head/body patterns and wraps flat four-view paintings (head, hair, body) onto the body as a textured GLB with a check render |
| `bake_faces.py`, `bake_faces.sh` | Bakes each 2D face cell of `assets/sprites/doll/faces.webp` onto the 3D head by three-quarter projection, mirroring the hidden side and filling with sampled skin (#593) |
| `build_match_wrestlers.py` | Builds the two painted match wrestlers (`assets/3d/match/painted_a.glb` with mohawk hair, `painted_b.glb` bald) from the approved paintings |
| `check_clipping.py` | Measures arm/chest mesh clipping in the painted match wrestler across `Idle_Loop`, `quick_jabs_A` and `quick_jabs_B` |
| `tests/builder_replay.sh` | Each family builder is run again: the committed spec must be what it writes now, and the replay from JSON must pose every bone as the builder did |
| `tests/run.sh`, `tests/test_rules.py`                  | Validator self-tests: Blender fixtures and rules tests on synthetic moves (run in CI)                   |

```sh
blender -b -P tools/blender/build_scene.py                                         # rebuild the scene (35 s)
blender -b -P tools/blender/builds.py                                              # four body shapes and evidence renders
blender -b tools/blender/wrestlers.blend -P tools/blender/families/suplex.py -- moves/snap_suplex.sheet.json
tools/blender/render.sh --out /tmp/suplex --move moves/snap_suplex.json              # build, render, validate
uv run tools/blender/frame_sheet.py /tmp/suplex /tmp/suplex/frames.png               # frames for a review
tools/blender/tests/equivalence.sh                                                  # moves still build what they built
tools/blender/tests/builder_replay.sh [move ...]                                    # spec is current; replay = build (slow)
tools/blender/tests/run.sh                                                          # all fixtures must behave
python3 -m unittest discover -s tools/blender/tests -p 'test_*.py'                  # rules tests (CI runs them)
blender -b tools/blender/wrestlers.blend -P tools/blender/export_gltf.py            # assets/3d/match/wrestler.glb for the live 3D match
```

Run the family builder on a copy of `wrestlers.blend` (it saves the file). `render.sh` exits 0 when the move renders
and validates, 3 when validation fails (the GIF, `validation.json` and the marked frames are still written), and
anything else when Blender fails. When a move changes on purpose, refresh its baseline with
`tests/equivalence.sh --update` and say so in the commit.

Passing the validator means the move is physically consistent. It does not mean it looks right: always watch the GIF.

## Painted four-view wrap (`wrap_paint.py`)

The image painter paints flat four-view pictures on the grey patterns (front, left, back, right, magenta behind).
`wrap_paint.py` renders those patterns with the same cameras as `head.py` and `body.py` (copies are in `tools/blender/`), projects the paint
back onto the mesh by surface direction with soft blending between views, and writes a textured GLB plus a check
render of the re-imported GLB.

```sh
blender -b -P tools/blender/wrap_paint.py -- --pattern head --out /tmp/head_pattern.png
blender -b -P tools/blender/wrap_paint.py -- --pattern body --out /tmp/body_pattern.png
blender -b -P tools/blender/wrap_paint.py -- --head head.png --hair hair.png --body body.png \
    --out /tmp/wrestler.glb --check /tmp/wrestler_check.png
```

Head and hair paintings follow the head pattern (3072x768, four 768 cells in a row); body paintings follow the
body pattern (3072x3072, four 1536 cells in a 2x2 grid). Hair painting uses `#00FF00` where there is no hair.
Head and body meet at the neck; hair is overlaid on the head wherever the hair painting is not green.
The exported material is unlit (`KHR_materials_unlit`) so colours match the painting, and the model's
separate eyebrow mesh is dropped because the head painting already carries the brows.
Add `--check-dir DIR` with `--check-views front,side,three-quarter` (the default list) to save separate
check renders named `check_front.png`, `check_side.png` and `check_three_quarter.png` (use `--check-prefix`
to change the start of the name). With only a head painting the views frame the head; with a body painting
they frame the whole body (`--check-frame` overrides).

## Baking faces from the 2D sheet (`bake_faces.py`)

`bake_faces.py` turns the 24 face cells of `assets/sprites/doll/faces.webp` into textured 3D heads
without a painter. Each cell is a three-quarter view turned to the right, so the script matches the
camera to that angle (`--yaw`, default -35 degrees), projects the cell onto the head's UVs, mirrors
the visible side across the sagittal plane for the hidden side (blended over the horizon so there is
no hard seam), and fills the rest (back, scalp, neck) with skin sampled from the cell. The drawn
outline is trimmed and the transparent margin is dilated so the edges do not bleed.

```sh
tools/blender/bake_faces.sh --faces 0,1,2,3 --out /tmp/bake_faces \
    --compare /path/to/suplex-saga-art/bake_compare.png --art /path/to/suplex-saga-art
tools/blender/bake_faces.sh --faces all --out /tmp/bake_faces --sheet /path/to/bake_all.png
```

Each face writes `face_XX.glb` (head + neck + eyes, unlit baked texture, same rig as the body).
`--compare` renders front, three-quarter and side next to the 2D cell and, for the same face, next
to a `wrap_paint.py` wrap of `head_face_XX.png` from `--art`. `--sheet` renders a contact sheet of
all selected faces. The wrapper runs Blender under `timeout 600`. Front and side views are warped
from a three-quarter source (the far eye is only a sliver in the 2D art); the matched three-quarter
view is the faithful one.

## Painted match wrestlers

`build_match_wrestlers.py` turns the approved paintings into the two wrestlers used by the live 3D match:
`assets/3d/match/painted_a.glb` (body_wrestler + head_face2 + hair_mohawk) and `painted_b.glb`
(body_wrestler + head_paint_test, no hair). The armature is named `Wrestler_A` and faces +X so the clips in
`assets/3d/match/wrestler.glb` play on them. Materials are unlit, the separate eyebrow mesh is dropped, and the
mohawk is a separate skinned `Hair` mesh with its own texture. The live match loads `painted_a.glb` and
`painted_b.glb` directly, so replacing or rebuilding those files drops in reshaped wrestlers. Pass `--model` to
wrap a reshaped body glTF; body shapes belong to `builds.py`.

```sh
blender -b -P tools/blender/build_match_wrestlers.py -- --art /path/to/suplex-saga-art
blender -b -P tools/blender/build_match_wrestlers.py -- --art /path/to/suplex-saga-art --model /path/to/body.gltf
blender -b -P tools/blender/check_clipping.py -- --glb assets/3d/match/painted_a.glb
```

## Kicks and headbutts

Set `strike_part` to `leg` or `head` and set `b_pelvis_cm` from A's starting X. These strikes skip the
hand fit. Use contact rules to check the final spacing after any per-key overrides.

- For a kick, set `strike_leg` to `r` or `l`. See `moves/big_boot.sheet.json` for the thigh, knee and boot
  angles. Change `A sweep` across keys for a roundhouse, with positive degrees towards A's left. Pivot
  with a root yaw anchored at the supporting ball. Per-key leg directions can replace the angle columns.
- For a headbutt, wind back and snap forward with `A torso` and `A head` (positive chin up). Use the
  grip channels for a shoulder hold and release. Both arms default to guard.
- For a knockdown, `B pitch` rotates the whole body backwards. `B torso` is the total forward tilt.
  `B thigh l/r` add forward flexion to the staggered stance. `B lift` raises the lowest mesh point in cm.

Run `python3 tools/blender/tests/strike_parts.py` to build short headbutt and roundhouse fixtures.

## Corner setup and validation

Set `"ring": "corner"` beside `stance` in the move spec's `setup`. Builders can call
`ring_corner.setup(True)` before posing and pass the same ring field to `common.write_spec`.
Replay creates the post, pad, two top ropes and hand targets and frames a flight from X=0 to X=3 m.
The pad spans X ±0.28 m and Y ±0.30 m with its top at Z=1.35 m. The rope centres at the
`SagaCorner.near` and `SagaCorner.far` empties are (0.30, −0.45, 1.325) and (0.30, 0.45, 1.325) m.
Read their world positions with `ring_corner.sample()['near']['point']` or the corresponding far key.
Omit `ring` for ordinary moves or set it to `null` to clear inherited setup.

In the **rules file**, use `surface` on each elevated support or plant and a named anchor as contact
endpoint `b`. This example covers the opening stance. Add inclusive `from_ms` and `to_ms` windows
in output time for each requirement before extending it to a move.

```json
{
  "support": [{ "actor": "A", "surface": "pad", "min_feet": 2 }],
  "planted": [
    { "actor": "A", "foot": "foot_l", "surface": "pad" },
    { "actor": "A", "foot": "foot_r", "surface": "pad" }
  ],
  "contacts": [
    { "id": "steady_right", "a": "A.hand_r", "b": "ring.near" },
    { "id": "steady_left", "a": "A.hand_l", "b": "ring.far" }
  ]
}
```

A boot must have its lowest mesh point within the pad footprint and height tolerances. A plant
also limits travel from its first frame. Use `toes_l` or `toes_r` for a separate heel-rise plant.
Only actual support in the named window counts against floating. Unnamed windows still use the mat.
Rope contacts measure the hand capsule against the 2.5 cm radius at the anchor with the usual
`max_gap` and `max_depth`. Run `render.sh --out /tmp/corner --move tests/corner.json` for a standing
fixture with both boots planted and hands free.

## Asking Astra

```sh
codex exec --skip-git-repo-check -c model_reasoning_effort=low --sandbox read-only \
  -C /mnt/extra/josh/code/suplex-saga [-i frames.png] -o answer.md "<prompt>"
```

Point it at its earlier sheets in `docs/moves/` for the format. Reviews go in `docs/moves/reviews/`.

## Per-key pose channels

Suplex, slam, behind, drop, mat_hold and strike all accept the same optional `channels` object. See
`moves/iron_forearm.sheet.json` for a shoulder hover, withdrawal and two-step stagger. Strike also accepts
`start_x` (metres, default −0.3) to frame the approach. Move world-space ankle and root points with it.

```json
{
  "channels": {
    "targets": [
      {"id": "shoulder", "on": "B", "bone": "upperarm_r", "offset": [0.18, 0, 0]},
      {"id": "belt", "on": "B", "bone": "pelvis", "offset": [0.15, 0.02, 0]}
    ],
    "grips": [
      {"id": "clasp", "actor": "A", "bone": "lowerarm_r", "target": "belt", "chain": 2}
    ],
    "keys": {
      "26": {
        "A": {
          "root": {"anchor": "ball_l", "yaw": 25, "pitch": 0, "roll": 0},
          "legs": {
            "l": {"support": "foot", "height": 0.036},
            "r": {"support": "free", "thigh": [1, -1, 0], "calf": [-1, -1, 0]}
          },
          "hands": {"l": {"target": "shoulder", "open": 1, "pole": [0, -1, 0.5], "influence": 0.8}}
        },
        "B": {"root": {"absolute": true, "world": [0.4, 0, 1.35], "roll": 15}},
        "grips": {"clasp": {"target": "shoulder", "offset": [0.1, 0, 0], "influence": 0.6}}
      }
    }
  }
}
```

Use the emitted spec's **sheet** frame numbers. The builder rejects skipped or merged keys. Overrides apply
only to the named key, so repeat them across a hold. Blender interpolates between output keys. The family
still builds its normal pose and timing first. For example, a drop's elbow fit still runs before overrides.

- `root` applies roll about X, pitch about Y, then yaw about Z in ring space, in degrees. The starting
  orientation is the family pose, or the bell stance with `absolute: true`. The anchor (default `pelvis`)
  stays at its current point or moves to `world` [x, y, z] in metres. For a full spin use successive keys
  less than 180 degrees apart. A world pelvis point with both legs free overrides a family's grounded lift.
- `legs.l` and `legs.r` optionally solve to a world `ankle` with knee `pole`, then apply any `thigh`,
  `calf` and `foot` aim directions. `support` selects `free` (default), `foot` (ball) or `knee` (calf head).
  The final vertical shift puts the lowest selected contact at its `height` (default 0.03 m foot, 0.07 m
  knee). Pose the free leg explicitly for clearance. For multiple contacts author compatible limb positions.
- `targets` and `grips` extend the family's setup by unique ID. Each key's `grips` can override any grip
  ID's `influence` (0–1, default family weight or zero), named `target` and replacement `offset` in metres.
  IK offsets are measured at setup and ride the bone. Each distinct binding gets its own keyed IK constraint.
- `hands.l` and `hands.r` place a wrist after both actors are posed. Use a named `target` on either actor,
  optional replacement `offset`, elbow `pole`, wrist `aim`, `open` (0 fist to 1 open) and reach `influence`
  (0 family pose to 1 full reach). Release any IK on that arm first. Offsets here use the target actor's
  current axes. Directions and offsets use [forward, up, left] in the relevant actor's frame. Two-bone
  solves clamp to reach.

## Moves so far

| Move            | Family | State                                                                                                   |
| --------------- | ------ | ------------------------------------------------------------------------------------------------------- |
| Snap suplex     | suplex | Owner approved the look (v5). Validator: 3 errors, the clinch overlaps (#246)                           |
| Vertical suplex | suplex | Astra's reviews: 7.5 then 8.5/10, both applied. Validator: only the clinch overlaps (#246). `docs/evidence/blender/` |
| Body slam | slam | Astra's reviews: 7.5, then 8.5 after its fixes; second round applied (v3). Validator: grips sink into the bodies (the same call as #246). `docs/evidence/blender/` |
| Quick jab | strike | Astra's review: 8/10; its fixes applied (v2). Passes the validator with no errors. `docs/evidence/blender/` |
| Knife-edge chop | strike | Astra's review: 6.5/10, its fixes applied (v2). Passes the validator. Side-on, the sweep reads mostly as depth. |

Astra's sheets for one base move per other family are in `docs/moves/`. The suplex, slam and strike families have builders (#250).
