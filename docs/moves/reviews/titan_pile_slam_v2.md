# Sit-Out Tombstone Slam v2 — independent visual review

Independent visual reviewer scored the actual 76-frame candidate F **8.3/10**. Both wrestlers' entire silhouettes and limbs were inspected in every frame; union of all raw alpha bounds (101,46)–(341,254) fits the 380×260 canvas. Strong lift, inverted hold, knee drop and upper-back landing. B's legs articulate down while his upper torso stays still. A recovers cleanly. Frames 48–53 show near-projected soles/forearm but no convincing penetration; B's far hand stays slightly raised at finish (minor).

Physical validation and replay:
- B's spine_03 XY remains (0.1479024,-0.2129034) m after landing (frames 43–75); maximum residual 0.00001 cm, compared with v1's approximately 56 cm slide.
- A's new 14–15 cm intermediate knee hop was corrected; actual f42–45 knee displacement now at most approximately 4.8 cm between consecutive frames. No rule tolerance changes or overlap caps.
- Full `check_move.sh titan_pile_slam v2`: GATE PASS; 76 frames, 0 errors, 3 warning groups (slight grapple capsule overlaps, rapid pose changes for A and B); builder/replay 0.0000 mm, 19/19 baselines equivalent, 33 rule unit tests passed. Only this move's baseline changed.
- [GIF](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/blender/titan_pile_slam_v2.gif), [18-frame sheet](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/blender/titan_pile_slam_v2_frames.png). Gate GIF SHA256 8b5fbba3999131f0cf9991c35e42e73d17658e2428ca1150b368fdfe0bb77760.

Model: gpt-6.2-astra
