# Agentastic audit: extracted moves that look least like their names (December 29, 20:48 CT)

Branch: `dot/local-agentastic-1229-2042`, claimed on issue #618. No move data changed; `moves/body_slam.json` untouched; no `dist/` or `assets/` staged; no server started.

## Method

I rendered all 17 real-clip extracted moves (the integrated set in `docs/extraction-integrity-618.md`) with
`pnpm move:strip <id> --reference hit` and compared each strip with its `docs/moves/<id>.md` sheet. Reference
strips use the 1.80 m reference skeletons (`medium/medium`), not the roster meshes; output is in
`node_modules/.cache/<id>-hit-reference-medium-medium.svg`. Joint positions below were measured on the same
reference rigs at the named hit keys.

Earlier audit comments on #618 had already flagged `big_boot` and `titan_pile_slam`; this pass re-checks the
current files and adds `kneeling_side_slam`. The three that read least like their names:

## 1. `titan_pile_slam` (Sit-Out Tombstone Slam) — B is flung flat a body-length away

At `frame_39` (1.300 s) B's hips are 0.59 m forward, 1.19 m up, pitch 207°. By `waist_l_end` (1.400 s) they
have moved to 1.23 m forward, 0.51 m up; at `impact` (1.433 s) they are 1.32 m forward, 0.29 m up, pitch 260°,
with B's head at 1.95 m forward / 0.17 m up. A is at 0.49 m forward / 0.44 m up with his knees down.

The numbers show B's hips travelling 0.73 m forward and 0.90 m down in 0.13 s. At impact B lies flat, his
pelvis 0.83 m in front of A's pelvis and 1.46 m from A's head to B's head. The strip reads as a forward slam /
press, not a tombstone piledriver. The sheet's frame 86 calls for B's hips at 37 cm, torso 250°, hip fold 105°,
with B's shoulders clearing A's knees (A knees 136° at hips 41 cm).

Suggested authoring fix:

- Pull the `waist_l_end` and `impact` B landmarks back ~0.6–0.7 m so B's upper back lands between A's knees.
  Keep B's forward near its `frame_39` value (0.59 m) instead of advancing it to 1.32 m.
- Keep B's pitch near 250°, set hips near 0.37 m, and key the ~105° hip fold at impact; keep A's knee drop
  (hips ~0.44 m, knees ~0.4 m) as it is.
## 2. `big_boot` (Big Boot) — boot hits waist height, 32 cm short of the face

At `impact` (0.500 s) A's right foot joint is at forward -0.05 / up 1.41 m while B's head is at forward 0.36 /
up 1.68 m. The authored `sole` contact (`right_ankle` → `head`) measures 0.468 m between capsule centres and
a **0.321 m gap** after the 0.047 m foot and 0.100 m head radii. At `sole_end` (0.567 s) the foot is at
-0.08 / 1.44 m, so the gap is worse (~0.35 m).

The sheet's frames 31–33 require the broad sole across B's mouth and nose with A's heel at 1.50–1.60 m. The
foot is both ~0.2 m too low and ~0.4 m behind B's head line, so the strip reads as a waist/body kick.

Suggested authoring fix:

- Raise the right foot at `impact` to a heel height of 1.50–1.60 m (about +0.15–0.20 m) and push it forward
  ~0.3 m (toward forward 0.2–0.3 m), or bring B's `impact` approach forward from 0.49 m to about 0.20 m and
  deepen B's knee bend; the sheet says to adjust B's approach distance and knee bend to meet the boot.
- Re-target the `sole` offset (currently forward 0.2661 / up -0.1585) to the mouth/nose and span
  `impact`→`sole_end` across frames 31–34 so the sole stays in contact while B's head yields.

## 3. `kneeling_side_slam` (Kneeling Side Slam) — A never kneels

Measured over all 30 hit poses, A's lowest knee joints are 0.14 m (left, 1.300 s) and 0.25 m (right, 0.400 s);
the lowest hips are 0.45 m (0.400 s). At `impact` (1.233 s) A's hips are 0.50 m and knees are 0.17 / 0.28 m,
with both feet still planted. The strip shows a deep squat and lift/drop, but no knee ever reaches the mat.

The reference sheet `docs/moves/kneeling_side_slam.md` explicitly says "A stays standing throughout", so the
extracted poses are faithful to that sheet and the name/ID is what disagrees. `docs/extraction-results.md`
and HANDOFF already note this crouch/name discrepancy; this pass confirms the current file still has no kneel.

Suggested authoring fix (owner decision):

- If the written sheet is intended, rename the move/ID to a side slam (e.g. `side_slam`) and update its display
  name; no pose change needed. Recommended: cheaper, and it matches the reviewed sheet.
- If the name is intended, add a genuine knee-down at the drop: key A's hips to ~0.30 m with both knee joints
  near 0.08–0.10 m at `impact`, hold through `frame_39` (~1.300 s), then stand back up. Lower B's landing to
  match the new A height.

## Runner-ups (not selected)

- `quick_jabs` (0.8 s) contains one authored jab despite the plural name; already noted in the extraction docs.
- `running_lariat` impact is 0.105 m short of B's chest (left upper arm capsule); it does run in from ~2.5 m.
- `anvil_press_slam`, `belly_to_belly`, `exploder_suplex`, `german_suplex`, `snap_suplex`, `vertical_suplex`,
  `blaze_chop`, `knife_edge_chop`, `elbow_smash`, `european_uppercut`, `haymaker`, `iron_forearm` all read as
  their names in the reference strips.

## Verification

- `pnpm move:strip` reference renders for all 17 extracted moves completed without errors.
- No move data or code was modified; `pnpm move:check` was not affected.
- Reference strips only; real roster meshes and size pairs were not run.

