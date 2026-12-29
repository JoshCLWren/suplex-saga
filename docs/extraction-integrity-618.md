# Real-clip extraction audit

Compared `03fa3fa7a49c570631070ed060842b7b2e82f67c` with its only parent `e6e0d77fbc558aafab20422143a095aef9e67f13`. These are the 19 exported hit tracks, not the owner’s separate body-slam reference. Of the 19 reviewed extractions, this branch integrates 17. The camel clutch and top rope splash files are byte-identical to the parent of the extraction; their measured alternatives remain on the untouched raw branch. All numeric joint targets, angles and times in the 17 integrated files are identical to their raw extractions. Validated all 19 with the project move checker. The original raw files passed that checker too: completeness is not schema validity.

| Move | Keys before → extracted | Contact counts before → raw → validated candidate | Duration before → raw (s) |
|---|---:|---:|---:|
| anvil_press_slam | 33 → 29 | 4 → 3 → 4 | 2.3333 → 2.333333 |
| belly_to_belly | 37 → 30 | 3 → 2 → 3 | 2.1333 → 2.133333 |
| big_boot | 18 → 17 | 1 → 0 → 1 | 1.4667 → 1.466667 |
| blaze_chop | 18 → 12 | 1 → 0 → 1 | 1 → 1 |
| camel_clutch | 5 → 54 | 1 → 4 → 7 | 1.94 → 4.4 |
| elbow_smash | 22 → 12 | 1 → 0 → 1 | 1 → 1 |
| european_uppercut | 25 → 17 | 1 → 0 → 1 | 1.4667 → 1.466667 |
| exploder_suplex | 31 → 25 | 4 → 3 → 4 | 1.9333 → 1.933333 |
| german_suplex | 45 → 44 | 6 → 4 → 6 | 2.6 → 2.6 |
| haymaker | 20 → 18 | 1 → 0 → 1 | 1.4667 → 1.466667 |
| iron_forearm | 26 → 18 | 1 → 0 → 1 | 1.6 → 1.6 |
| kneeling_side_slam | 26 → 29 | 4 → 3 → 4 | 2 → 2 |
| knife_edge_chop | 15 → 16 | 1 → 0 → 1 | 1.2667 → 1.266667 |
| quick_jabs | 12 → 11 | 1 → 0 → 1 | 0.8 → 0.8 |
| running_lariat | 37 → 22 | 1 → 0 → 1 | 1.6 → 1.6 |
| snap_suplex | 28 → 20 | 4 → 3 → 4 | 1.5 → 1.5 |
| titan_pile_slam | 40 → 34 | 7 → 6 → 7 | 2.5 → 2.5 |
| top_rope_splash | 7 → 38 | 1 → 6 → 7 | 1.66 → 3.266667 |
| vertical_suplex | 46 → 54 | 4 → 3 → 4 | 4.8 → 4.8 |

## Findings and disposition

- Reproduced: the exporter replaced the entire contact list, including every strike in this batch, with only hand support and ring contacts. Restored authored identifiers, roles, kinds and their Blender rule windows on real sampled keys; retained the six ring anchors on the splash; added the camel clutch’s paired arm captures, clasp and thigh supports from its rules. All 47 pre-extraction contact names survived validation on the candidates; the two parked moves retain their original authored metadata on this branch. Re-extraction now checks authored keys before writing, keeps existing named metadata and adds only distinct setup contacts.
- All secondary outcomes, overrides, held poses, ending states and props are unchanged in all 19. The raw shakeup is confined to hit key sampling, contacts and two impact targets. Several baseline `f_N` keys were neutral sample indices, not authored named events. All non-sample original key names survive for 17 moves. The camel clutch switched from a 1.94 s demonstration to a 4.40 s clip: ready / lower / tableau do not survive as standalone names. The splash switched from 1.66 to 3.266667 s: perch / coil / flight / spread / landing / settle / roll_clear are not the setup’s key names. Do not overlay former timestamps or claim these names survived. Those two hand-keyed timelines are not one-to-one; do not merge them as a name-preserving conversion without reconciling the intended aliases. A trial restored `seat` and `cover` via the measured clip’s rule windows and passed the schema, but that did not reconcile the missing authored key names. The trial is excluded. Before replacing these two moves, match the old named landmarks to the reviewed clip by inspecting both timelines and record each approved correspondence; an elapsed-time scale alone is not evidence.
- Reproduced German camera crop: extremal reference-rig joint x = −1.160 NDC; −1 is the left edge. The compare tool now fits a single camera over both skinned performances at every frame being compared. Recheck the final pictures with actual packs.
- German timing: sampled defender upper-back reference points (height in metres) at 1.100/1.133/1.167/1.200/1.233 s are .219/.143/.125/.138/.144. The sheet explicitly calls frame 68 the impact; visually the local strip still looks airborne. Moving damage to the bridge is not supported by the numbers. Verify actual shoulder surface against the mat with the configured pair before changing the timing or claiming the contact is physically solved. The reported small ankle twist is not independently verified.
- The owner’s 4.30-second body slam is intentional; its timing is not expected to match the legacy clip. No edit to `body_slam.json` or its setup. No new pose coordinates were authored.
- Absent from the supplied real GLB: `leg_drop`, `running_big_boot`, `sidewalk_slam`, `stomp`, `superkick`. These need an asset export; the checker cannot supply a missing clip.
