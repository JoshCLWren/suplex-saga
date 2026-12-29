# Real-clip extraction results (#618)

Run on Josh machine with the real `assets/3d/match/wrestler.glb` on `dot/local-extract-agentastic`.
`moves/body_slam.json` was not touched.

## Method

For each move whose `_A`/`_B` animations exist in `wrestler.glb`:

1. `pnpm move:from-clip <id>` (rewrites hit poses, impact and contacts)
2. `pnpm move:check moves/<id>.json`
3. `pnpm move:from-clip <id> --compare` and inspect the side-by-side frames at start, intermediate poses, impact and end

The local raw-extraction run reported 19 checker passes and side-by-side comparisons. The subsequent independent
[extraction integrity audit](extraction-integrity-618.md) found lost authored contacts and timeline-name mismatches.
The accepted 17 preserve the actual sampled poses and restored authored metadata; non-hit outcomes, size
overrides, held poses, endings and props were preserved. The two incompatible timelines were left out.

## Extracted and validated (19 raw tracks; 17 integrated)

Camel Clutch and Top Rope Splash remain the pre-extraction placeholders. Their raw candidates (54 poses /
4.4000 s and 38 poses / 3.2667 s respectively) are not integrated until Josh maps the old named landmarks to the
new timelines. See the integrity audit before re-extracting.

The table below is a **snapshot of the checked-in hit results at `6b2be263`**, read from the actual move files.
The 17 integrated pose times and numeric body poses still match raw commit `03fa3fa7`; both parked files are
byte-identical to its pre-extraction parent `e6e0d77f`. The notes describe the original raw comparison, not new visual validation of these current moves. Counts and
durations are historical evidence, not a test invariant: legitimate author edits, additions or Ready promotions
must not be blocked by a stale documentation snapshot.

| ID | Poses | End s | Contacts | Disposition / original comparison notes |
|---|---:|---:|---:|---|
| anvil_press_slam | 29 | 2.3333 | 4 | integrated; press, lift, slam and stand-over end |
| belly_to_belly | 30 | 2.1333 | 3 | integrated; belly-to-belly lift and ending |
| big_boot | 17 | 1.4667 | 1 | integrated; kick contact and defender fall |
| blaze_chop | 12 | 1.0000 | 1 | integrated; chop contact and recoil |
| camel_clutch | 5 | 1.9400 | 1 | parked pre-extraction placeholder, not the raw candidate |
| elbow_smash | 12 | 1.0000 | 1 | integrated; elbow contact and head snap |
| european_uppercut | 17 | 1.4667 | 1 | integrated; uppercut contact and head snap |
| exploder_suplex | 25 | 1.9333 | 4 | integrated; wrap, lift, release and landing |
| german_suplex | 44 | 2.6000 | 6 | integrated; bridge hold retained; verify actual landing timing and shoulder contact |
| haymaker | 18 | 1.4667 | 1 | integrated; wind-up and contact |
| iron_forearm | 18 | 1.6000 | 1 | integrated; forearm contact and recoil |
| kneeling_side_slam | 29 | 2.0000 | 4 | integrated; scoop, lift, slam and standing end; review the crouch/name discrepancy |
| knife_edge_chop | 16 | 1.2667 | 1 | integrated; chop contact and recoil |
| quick_jabs | 11 | 0.8000 | 1 | integrated; one authored jab despite the plural name |
| running_lariat | 22 | 1.6000 | 1 | integrated; run-in, clothesline and fall |
| snap_suplex | 20 | 1.5000 | 4 | integrated; facelock, snap and landing |
| titan_pile_slam | 34 | 2.5000 | 7 | integrated; shoulder/waist grips, lift, piledriver landing and end |
| top_rope_splash | 7 | 1.6600 | 1 | parked pre-extraction placeholder, not the raw candidate |
| vertical_suplex | 54 | 4.8000 | 4 | integrated; facelock, waist grip, lift, drop and both-down ending |

## Not extracted

No `_A`/`_B` animation pair exists in `assets/3d/match/wrestler.glb` for these setups, so they were not
attempted in that extraction pass. Their move files have authored hit poses but no extracted animation from that
GLB:

- `leg_drop`
- `running_big_boot`
- `sidewalk_slam` (extraction fails with `Error: no animation called sidewalk_slam_A`)
- `stomp`
- `superkick`

`body_slam` exists in the binary but was left untouched as instructed.

## Known gaps

- `running_big_boot` and `superkick` remain source-confirmed only (see `docs/clip-setup-inventory-618.md`).
- No browser playtest was run in that local extraction pass. The updated snapshot was checked from file data only;
  real-roster contact and movement still need the local checks. It does not certify a playable or polished move.
