# Snap suplex: move sheet

Source: Astra (owner's anatomy assistant), December 26, 2026, condensed to the parts the Blender script uses.
Script: `tools/blender/moves/snap_suplex.py`. Sheet frames are at 60 fps; the script keys at 30 (frame // 2).

A snap suplex shows acceleration, not strength: no hang at the top, the hips lead and the feet follow, and
both men turn around the moving contact at their shoulders.

## Master keyframe table (torso tilt from upright)

| Frame | A (lifter) | B (thrown) | Event                             |
| ----: | ---------: | ---------: | --------------------------------- |
|     1 |         10 |         45 | Approach                          |
|     8 |         15 |         65 | Front facelock                    |
|    16 |         20 |         80 | Waistband grip                    |
|    22 |         25 |         85 | Compression                       |
|    26 |         30 |         90 | Rear leg sweep                    |
|    28 |         30 |         90 | Deepest dip (hold 1-2 frames)     |
|    31 |         18 |         95 | Explosive extension               |
|    34 |          5 |        110 | Heels rise                        |
|    36 |         -8 |        125 | Feet airborne                     |
|    39 |        -20 |        145 | Hips accelerate                   |
|    42 |        -34 |        165 | Rapid inversion                   |
|    44 |        -44 |        180 | Vertical (2-4 frames, no hang)    |
|    46 |        -53 |        198 | Legs whip overhead                |
|    49 |        -66 |        222 | Downward rotation                 |
|    52 |        -78 |        246 | Back nears mat                    |
|    54 |        -85 |        258 | Pre-impact                        |
|    56 |        -89 |        267 | Impact: B's shoulder blades first |
|    59 |        -90 |        270 | B's pelvis lands                  |
|    63 |        -86 |        266 | Rebound                           |
|    68 |        -89 |        269 | Settle                            |
|    76 |        -80 |        260 | Selling                           |
|    96 |        -60 |        265 | Recovery                          |

## Contacts and grip schedule

A's left arm round B's neck (B's head under A's left armpit); A's right hand on B's left waistband; B's left
arm draped over A's right shoulder.

| Frames | Facelock | Waist grip | Draped arm |
| ------ | -------: | ---------: | ---------: |
| 1-8    |   0-100% |         0% |      0-80% |
| 9-16   |     100% |     0-100% |    80-100% |
| 17-44  |     100% |       100% |       100% |
| 45-49  |     100% |       100% |    100-60% |
| 50-53  |  100-40% |    100-40% |      60-0% |
| 54-56  |    40-0% |      40-0% |         0% |
| 57-96  |       0% |         0% |         0% |

## Failures to check for

- Thrown man floats at the top: no hold at vertical.
- Thrown man is a rigid plank: bend spread across spine, hips and knees.
- Bodies separate during the lift: keep the facelock, shoulder and waistband contacts.
- He turns around his stomach: shoulders and pelvis follow separate paths.
- Looks like a vertical suplex: less height, no hang.
- Lands on his head: upper back lands first.
- Everything lands on the same frame: shoulders, then pelvis, then legs.
- Both bounce the same: vary the rebound.
