# Clip extraction setup inventory (#618)

Base c31270ff4b0c99617db0c1a3c7e8acc07bf9b80a; Body Slam unchanged. 24 setups, no pose edits. The 25 versioned specs and export_gltf.py default export of every spec's A/B actions provide the source inventory. The pinned binary metadata shows wrestler.glb exists, but its animation header is unavailable. An earlier retained GLB contains 23 pairs; Running Big Boot and Superkick are source-confirmed only. Earlier GLB first-pelvis midpoints match frozen baselines; newer clips use baselines. Actual asset timing and origin must be verified locally. The reviewed Body Slam setup midpoint differs from its earlier baseline; leave it untouched.

| ID | Middle m | End seconds | Moments | Holds |
|---|---:|---:|---:|---:|
| anvil_press_slam | -0.563 | 2.333333 | 29 | 3 |
| belly_to_belly | 0.575 | 2.133333 | 30 | 2 |
| big_boot | -0.61 | 1.466667 | 17 | 0 |
| blaze_chop | 0.0919 | 1 | 12 | 0 |
| camel_clutch | -0.755 | 4.4 | 54 | 4 |
| elbow_smash | 0.065 | 1 | 12 | 0 |
| european_uppercut | -0.19 | 1.466667 | 17 | 0 |
| exploder_suplex | 0.26 | 1.933333 | 25 | 3 |
| german_suplex | 0.18 | 2.6 | 44 | 4 |
| haymaker | 0.159 | 1.466667 | 18 | 0 |
| iron_forearm | -0.785 | 1.6 | 18 | 0 |
| kneeling_side_slam | -0.15 | 2 | 29 | 3 |
| knife_edge_chop | 0.0919 | 1.266667 | 16 | 0 |
| leg_drop | -0.175 | 2.266667 | 27 | 0 |
| quick_jabs | 0.1151 | 0.8 | 11 | 0 |
| running_big_boot | -1.7 | 1.066667 | 13 | 0 |
| running_lariat | -2.2693 | 1.6 | 22 | 0 |
| sidewalk_slam | 0.1522 | 2.166667 | 33 | 3 |
| snap_suplex | 0.3066 | 1.5 | 20 | 3 |
| stomp | 0.02 | 1.333333 | 18 | 0 |
| superkick | -0.82 | 1.266667 | 15 | 0 |
| titan_pile_slam | -1.45 | 2.5 | 34 | 6 |
| top_rope_splash | 1.545 | 3.266667 | 38 | 0 |
| vertical_suplex | 0.3066 | 4.8 | 54 | 3 |

Moments use sheet output frames at 30 fps, with samples <=3 frames apart and rule boundary keys. Grip timings use original rules in milliseconds; one anatomical target selected where proxy alternatives exist. Short strikes are not grips. Camel Clutch peak pull at sheet 84 (50 degrees) is impact; sheet 96 is the held pose. No hand edits to move files.

## Owner extraction prerequisites

The CLI requires a moves/<id>.json with a hit result before sampling. Only Body Slam, Camel Clutch and Top Rope Splash exist on the pinned head. The 22 missing metadata files: anvil_press_slam, belly_to_belly, big_boot, blaze_chop, elbow_smash, european_uppercut, exploder_suplex, german_suplex, haymaker, iron_forearm, kneeling_side_slam, knife_edge_chop, leg_drop, quick_jabs, running_big_boot, running_lariat, sidewalk_slam, snap_suplex, stomp, superkick, titan_pile_slam, vertical_suplex. Use existing conversion metadata or bootstrap extraction; do not hand-fix poses.

Current extractor generates contact IDs from actor/hand only; Camel Clutch and Sit-Out Tombstone Slam have repeated grip windows on the same hands, producing duplicate IDs. Include a window index in the IDs. The extractor also hardcodes slam sound, clears size overrides, and leaves heldPose references unchanged; preserve appropriate metadata. Top Rope Splash starts with ring grips (not representable as body-only Hold), and pad plants cannot be anchored by the current extractor. Its source registry ends A standing, B down, unlike the old example's both-down metadata. Confirm actual output. German bridge has named bridge moment.

Verify both actual action names/durations; run move:from-clip, move:check, and move:from-clip --compare locally. No extraction or model rendering was run here. Heavy Forearm and Elbow Drop are unbuilt, version null; the four branch-only animations are not in pinned registry and excluded.
