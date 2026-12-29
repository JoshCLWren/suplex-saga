# Move-file conversion, first pass (#618)

All 26 new files are **drafts**. They describe the existing 3D **hit** animation, not alternate outcomes invented for this conversion. None has been posed or rendered through the new format: that needs #617. Passing the format checker does not prove the wrists touch or that the body looks convincing.

## Coverage

Base: format PR #624 at `99614ac2054522f3032bcebbe0b41d0dd1ae159d`. Each file is at `moves/<existing-id>.json`; filenames keep the gameplay IDs rather than deriving new ones from display names.

| Source | Move IDs |
| --- | --- |
| Built strikes, including kicks | `big_boot`, `blaze_chop`, `elbow_smash`, `european_uppercut`, `haymaker`, `iron_forearm`, `knife_edge_chop`, `quick_jabs`, `superkick` |
| Built slams and suplexes | `anvil_press_slam` (Gorilla Press Slam), `belly_to_belly`, `exploder_suplex`, `german_suplex`, `kneeling_side_slam`, `sidewalk_slam`, `snap_suplex`, `titan_pile_slam` (Sit-Out Tombstone Slam), `vertical_suplex` |
| Built running/ground | `running_big_boot`, `running_lariat`, `leg_drop`, `stomp` |
| Additional built work on open branches | `fist_drop` (#565 at `f18c780dc9fa2ad8804f3abf57668d39b0b5d399`), `forearm_to_the_back` (#571 at `5b4e9b8d9e19c59a0dda6923fdd71de25ba29b6c`), `body_kick` (#578 at `fadd2e96e49882a33c062c835019680d6ba82501`), `frog_splash` (#589 at `ee2e7051e0187479b4f07a8271cd9ffe2f2463f8`) |

The format branch's three examples, Body Slam, Camel Clutch and Top Rope Splash, are untouched. Heavy Forearm and Elbow Drop have authoring material but no completed move/pose baseline on the pinned format head. Nothing here presents those as completed conversions. The alternate lariat on #501 is not a separate move.

## What the drafts preserve

- Poses and timing come from the frozen two-wrestler skeleton in `tools/blender/tests/baselines/<id>.pose.json.gz`, sampled at 30 fps, plus each move's sheet and contact rules. Every fourth source frame is kept, alongside authored phases, contact endpoints and changes in foot support. 1,458 original frame pairs became 739 editable poses and 61 timed contacts. Duration is preserved to 0.1 ms in every file.
- The start origin is halfway between the two hips; world-space forward points from the attacker to the defender. Both wrestlers keep separate root orientations and chest directions. The Frog Splash uses the corner during the perch and start space after takeoff. German Suplex has an explicit bridge pin and release.
- Hand and foot positions, elbow/knee directions and grounded contacts come from the measured skeleton. An unchanged plant uses one explicit touchdown position instead of accumulating the old clip's sole jitter. Grips and strike contacts reference named parts or ropes; grip shape changes on release. Game rules are taken from the actual move definitions (including edits), and finish positions from the built position registry.

## What does not round-trip

1. **Contacts:** Blender rules can accept one of several surfaces, a proxy capsule, distance/depth tolerances and a first-impact ordering. Format 1 names one body/ring part per contact. The closest allowed pair at the middle of the window becomes the draft's contact. Expect to tune wrist/elbow offsets against real models when #617 lands. Per-contact IK influence and simultaneous alternative surfaces aren't preserved.
2. **Articulation:** bone-by-bone twists, individual finger curls and Blender interpolation tangents are not stored. These drafts use palm, elbow and knee directions; a compact hand shape; and head nod and any explicit sheet head turn. They preserve motion endpoints, not exact mesh equivalence between keys.
3. **Secondary impacts:** named contact windows can express multiple beats (e.g. Stomp), but a result carries only one gameplay/sound impact. No extra damage or sound events were invented.
4. **No alternate performances in the source:** the legacy clips do not provide separate miss/blocked or five-size performances. The format supports those; these files deliberately contain only the hit track and no size overrides. Kneeling, reclining and seated final source positions map to the gameplay `down` state; pose geometry remains in the final key.

## Recheck

Run `pnpm move:check moves/<id>.json` against this branch. All 26 pass the actual checker from the pinned format head; its default all-files command also passes all 29 files, including the three unchanged examples. A separate numerical check verified every new draft's duration against its source, strictly ordered poses no more than four source frames apart, and valid named contact endpoints. The next check is to render them through #617, prioritizing the rope departure, narrow strike contacts and inverted grapples, before promotion out of draft.
