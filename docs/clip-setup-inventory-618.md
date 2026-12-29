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

## Integration status at a0fdf1f531564ca8bdeb54cf197e2b1a7e9de7b3

22 pre-existing draft move files copied byte-for-byte from dot/move-conversion-618 at 38500c4f0919b010cc31c3007840d3f1730a262c. They are metadata and placeholder hit tracks for the extractor to replace; they are not approved clip conversions. Top Rope Splash's existing hit ending metadata is corrected to attacker standing, defender down (per source registry), without editing its poses. Alternate outcomes remain unchanged. All 24 setups explicitly supply impact and source-appropriate sound (slam for slams, hit for strikes and Camel Clutch). The current extractor at this revision generates distinct IDs for sequential grips and validates generated data before writing. No model extraction was run.

### Remaining local extraction requirements
- Verify the actual binary's animation inventory, lengths and origin; Running Big Boot and Superkick were not found in the older GLB but are confirmed by pinned source.
- Top Rope Splash now has source-corner metadata (post at clip X=0), two rope-hand contact spans, separate sole and toe pad support spans with the physical source pad height 1.35 m. The extractor converts corner hips without scaling their height, preserves the post-aligned clip coordinates, keeps a fixed pad target per declared support span, and emits ring contacts. Source `near`/`far` rope names are camera-side names, mapped to the wrestler's right/left ring ropes respectively with sampled offsets. Numeric tests confirm the generated perched opening passes `readMove`; real GLB extraction and visual comparison are still required. Its ending metadata matches the source; placeholder poses await extraction.
- If any size override or heldPose references an old pose key, preserve/remap it before the generated output can pass readMove. German's bridge and Camel Clutch's hold named moments are preserved. Confirm body slam's previously authored setup (unchanged) if re-extracting; its existing size override may reference a replaced pose.
- All other setups can be attempted locally with the real models. Run pnpm move:check, then compare the extraction side by side; this branch does not claim actual clip/model results.
- Heavy Forearm and Elbow Drop remain unbuilt (version null); four branch-only clips remain outside the pinned registry.
