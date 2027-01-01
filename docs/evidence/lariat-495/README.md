# Running Lariat · #495

Draft for Josh and independent review after [Terra’s feedback](https://github.com/JoshCLWren/suplex-saga/pull/766#issuecomment-8257938634). This revision incorporates main through `25e2db2`. The candidate branches from `19778f9`, which has the same live Running Lariat as `99dbed8`. Main and #748 stay untouched. The existing Ready flag is unchanged for import and match testing. No approval or promotion is implied.

## Watch the pass

[Shipped move](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/lariat-495/before.gif) · [Kojiro attacks](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/lariat-495/after.gif) · [Tane attacks](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/lariat-495/reverse.gif) · [Impact detail](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/lariat-495/contact.jpg) · [Phone match](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/lariat-495/phone-hit.png)

Compare the prior draft at 2fbbccd ([Kojiro](https://github.com/JoshCLWren/suplex-saga/blob/2fbbccde3c507c0bf8f9733321eaa5f03c3995bf/docs/evidence/lariat-495/after.gif), [Tane](https://github.com/JoshCLWren/suplex-saga/blob/2fbbccde3c507c0bf8f9733321eaa5f03c3995bf/docs/evidence/lariat-495/reverse.gif)) against these [Kojiro frames](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/lariat-495/review.jpg) and [Tane frames](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/lariat-495/review-reverse.jpg). The left half of each sheet is the reviewed draft. The right half is the revision. Each half includes the match direction and side.

The original move held the head and stepped 0.345 m forward to impact. The new run covers 2.456 authored metres in 770 ms, with alternating footfalls, a brief flight between steps and the outside arm counterbalancing the sweep. The run is angled across the ring so the fixed game view can see the strike. Kojiro’s chest turns from 32° at 620 ms through −18° at contact to −51° at 860 ms. The right arm opens before the final foot plant. He runs past and turns as Tane takes a back bump. The late receiver poses adapt [#748’s landing](https://github.com/JoshCLWren/suplex-saga/commit/3bf7aa71192cf71141272d9cae343406b71cd594) with revised boot paths, a shallower back bump and an earlier chin tuck.

The silent GIFs use 40 samples at 24 fps, rounded to milliseconds, with the final sample clamped to 1.62 s. The candidate views are the match viewing direction and a side view along the striking arm, which foreshortens the contact. The diagnostic cameras follow the midpoint. The shipped comparison uses the original side and three-quarter diagnostic views. See [original keys](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/lariat-495/before-keys.jpg), [candidate keys](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/lariat-495/after-keys.jpg), [reverse keys](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/lariat-495/reverse-keys.jpg), [miss](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/lariat-495/miss-keys.jpg), [guard](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/lariat-495/blocked-keys.jpg) and the [reference viewing log](references.md).

## What the numbers measure

The production `loadMen` path resolves the committed Kojiro Sakamoto and Tane Whakatau source-quality GLBs. Each clone uses `Skeleton`, `rosterMeasurements` and `filePlayback.draw(ms)`. For the posed mesh, select distinct world vertices with combined skin weight above 0.55 for each region. Use `skinProximity` against spine_02, spine_03 and neck_01. Distances are unsigned nearest sampled vertex pairs. An exact first triangle collision or signed penetration cannot be inferred. The floor samples instead use minimum world Y of the full posed mesh, including gear. Negative numbers are below the mat.

The authored hit sound and reaction key is **770 ms**, between regular GIF samples at 750 and 792 ms. Use the exact keys above for timing. With Kojiro attacking, the miss at that instant clears the chest by 763 mm. The block comes within 2.2 mm of the raised hands/forearms while keeping 190 mm from the chest. The file keeps the original eligibility, cost, power, hit/miss/block states and endings.

### Sweep

The poses through the cue are identical to 2fbbccd. Scanning 744–771 ms at 1 ms intervals, the first sample within 10 mm of the upper torso was Kojiro’s forearm at **769 ms** (8.84 mm) and Tane’s upper arm at **755 ms** (6.73 mm). Tane still leads the cue by 15 ms. At the cue, the forearms are within 5.6° and 7.4° respectively of perpendicular to the run. The open hand now moves down as the shoulder turns through.

Upper arm / forearm / hand distance to the upper torso, mm

| ms | Kojiro strikes | Tane strikes |
|---:|---:|---:|
| 770 | 20.23 / 5.25 / 21.17 | 0.70 / 0.89 / 59.23 |
| 775 | 16.15 / 1.12 / 6.20 | 0.76 / 0.32 / 53.28 |
| 790 | 17.18 / 1.22 / 2.44 | 0.84 / 0.70 / 32.47 |
| 810 | 9.67 / 0.54 / 0.82 | 0.72 / 0.31 / 26.68 |
| 833 | 50.56 / 1.10 / 2.97 | 26.77 / 1.54 / 35.90 |
| 860 | 115.89 / 46.96 / 73.87 | 105.39 / 43.80 / 98.21 |

Hand to the receiver’s Head region, mm, prior → revised

| ms | Kojiro strikes | Tane strikes |
|---:|---:|---:|
| 810 | 1.36 → 78.49 | 73.65 → 148.17 |
| 833 | 48.60 → 191.50 | 90.53 → 239.24 |

The Head bone includes the entire weighted head mesh. The hand still passes close at the unchanged cue (1.16 mm for Kojiro and 77.03 mm for Tane). This test does not isolate the face. Check the hand’s silhouette and any chest brush visually.

### Clearance through the fall

Nearest leg to opposing upper body, mm. Leg regions include both thighs, calves, feet and balls of the feet. The opposing region covers pelvis, spine, clavicles, arms and hands. At 958 ms the prior draft measured 1.6 mm in both directions. The new path separates the boots and knees from the passing arm. A flat projection can still show overlap.

| ms | Tane falls | Kojiro falls |
|---:|---:|---:|
| 917 | 162.30 | 130.70 |
| 950 | 261.75 | 238.17 |
| 958 | 282.95 | 258.44 |
| 975 | 342.67 | 356.42 |
| 1000 | 424.72 | 416.49 |
| 1060 | 485.08 | 457.05 |
| 1115 | 471.81 | 496.61 |

Lowest back region / Head / whole receiver above the mat, mm. The back region combines spine and clavicle weights. The head stays above the back as it lands. The legs rise while the pitch stops at −96° instead of −105°.

| ms | Tane falls | Kojiro falls |
|---:|---:|---:|
| 1115 | 194.55 / 266.67 / 78.87 | 232.85 / 289.04 / 73.72 |
| 1160 | 35.40 / 118.76 / 35.40 | 42.36 / 106.79 / 42.36 |
| 1170 | 0.12 / 85.97 / 0.12 | -0.09 / 66.19 / -0.09 |
| 1180 | 0.03 / 90.60 / 0.03 | -0.11 / 70.06 / -0.11 |
| 1208 | 0.21 / 103.94 / 0.21 | 0.29 / 81.18 / 0.29 |
| 1230 | 0.85 / 114.78 / 0.85 | 0.55 / 90.17 / 0.55 |
| 1290 | 36.83 / 164.74 / -0.77 | 58.22 / 163.86 / 0.32 |
| 1620 | 35.91 / 137.55 / -2.02 | 59.23 / 147.88 / 0.19 |

### Game verification

[Both game runs](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/lariat-495/matches.jpg) · [Kojiro’s follow-through at 835 ms](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/lariat-495/phone-835.png) · [Title import from initial review](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/lariat-495/import.png)

From the title screen use Import Move, choose `moves/running_lariat.json`, then start a singles match and select Running Lariat when eligible. The controlled test used the current development bundle in memory at 390 × 844 in Chromium, set the two model slots, adjusted eligibility, selected the actual battle menu entry and fixed the random roll for a hit. Both runs returned to the player menu. The harness held the move clock briefly for screenshots. In reverse the HUD keeps Kojiro and Esteban’s names while the attacking and receiving meshes are Tane and Kojiro. That run stepped from 820 to 870 ms, so the reverse 833 ms frame comes from the deterministic game poser. Check the landing near the right ropes, residual gear clipping and the close pass of the hand at the cue. No physical handset, hosted deployment or other wrestler sizes were tested.

`pnpm move:check moves/running_lariat.json` and 180 focused tests across ten files passed. [CI on c565faf](https://github.com/JoshCLWren/suplex-saga/actions/runs/52999232551) passed the full check, build and career playtest. The move JSON is identical to that commit. Restore only this move from main to revert the gameplay change.
