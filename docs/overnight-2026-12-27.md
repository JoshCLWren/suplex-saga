# Overnight, December 27

What happened while the owner slept. Everything here is tooling for making moves; nothing in the game changed. Each
line was released on its own, with CI green and `main` matching the tested commit.

## Moves you can look at

| Move            | Astra's score                                            | Look at                                         |
| --------------- | -------------------------------------------------------- | ----------------------------------------------- |
| Vertical suplex | 7.5, then 8.5 after its fixes                            | `docs/evidence/blender/vertical_suplex_v3.gif`  |
| Body slam       | 7.5, then 8.5; second fixes in                           | `docs/evidence/blender/body_slam_v3.gif`        |
| Quick jab       | 8, its fixes are in; first move with no validator errors | `docs/evidence/blender/quick_jabs_v2.gif`       |
| Knife-edge chop | 6.5, its fixes are in; passes the validator              | `docs/evidence/blender/knife_edge_chop_v2.gif`  |
| Snap suplex     | (you approved v5)                                        | unchanged except two small physics fixes, below |

## Done

| Release          | What                                                                                                                                                                                                  |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0.72.6           | Blender move pipeline and validator, with Astra's review fixes (failing checks fail, feet can't lift, grips have a depth limit)                                                                       |
| 0.72.7           | Moves as JSON; the snap suplex rebuilt from JSON matches the original to 0.0008 mm                                                                                                                    |
| 0.72.8           | One builder for every suplex; vertical suplex from Astra's sheet; Astra's sheets for the base move of every family                                                                                    |
| 0.72.9           | Handoff and this summary                                                                                                                                                                              |
| 0.72.10          | Grip tuning tool; feet kept above the mat                                                                                                                                                             |
| 0.72.11, 0.72.12 | Vertical suplex after Astra's two reviews; grips switched on before posing; README rewritten                                                                                                          |
| 0.72.13          | Slam family and the body slam; every move locked to a stored pose baseline                                                                                                                            |
| 0.72.14          | Body slam after Astra's second review; a fist step for punches                                                                                                                                        |
| 0.72.15          | Strike family and the quick jab (closed fists, B recoils head first, heel rises on the rear foot)                                                                                                     |
| 0.72.16          | The knife-edge chop: strikes can follow a hand path from Astra, placed by an arm solver                                                                                                               |
| 0.72.17          | Strikers can walk in (feet placed from the sheet). The heavy forearm built this way is not ready: at the range it needs, the bodies overlap (#258)                                                    |
| 0.72.18          | Fixed: a move could replay differently from how it was built (who is posed first now travels with the move); a check that every move's replay matches its build. Elbow drop started, not ready (#261) |

Small changes to the snap suplex you approved, both physics corrections: feet no longer sink up to 3 cm in the
clinch (one arm moves 5 cm for one frame), and red follows his own body down in the fall (a few cm lower). It plays
the same.

## Decided this morning (#246, #264)

- Grappling: tangled arms may overlap while the men are locked up, capped at today's approved depth
  (`tools/blender/cap_overlaps.py`). All five built moves now pass the validator (0.72.20). The overlaps are
  real (15-30 cm on the capsules); the camera turn below will show whether any of them is visible, and those get
  re-posed.
- Camera: turned about 15 degrees towards the front; every move is re-rendered.
- Heads: painted heads sit on the Blender bodies.
- The game goes 3D with only the built moves, adding moves as they are made. First target: one real match with the
  jab, the body slam and stand/walk/hit/fall/get-up (#264).

## Not done yet

- Moves where the attacker runs or walks in first (forearm, lariat, big boot, spear): #258.
- The elbow drop lands with A's trunk flat, so his elbow can't come down onto B: #261.
- Builders for the other families (#250); Astra's sheets for their base moves are ready in `docs/moves/`.
- Nothing is in the game yet.
