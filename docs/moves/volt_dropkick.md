## 1. Summary

Snap Dropkick is a faster, sharper version of the base dropkick, with a short running approach and an explosive two-foot takeoff.  
A folds tightly in the air, then fires both boots into B's upper chest almost simultaneously with reaching the apex.  
B flies backward while A twists through the recoil, lands face down and springs back to his feet.

## 2. Master keyframe table

Sheet frames at 60 fps. Angles in degrees, distances in metres. A faces right, B faces left. Compared with `dropkick.md`, shorten the gather, accelerate the extension and replace A's back landing with a twisting forward landing.

- **Sheet frame** — Animation frame, starting at 1.
- **A torso** — Pelvis-to-shoulder tilt from upright, positive forward, negative backward, −90° horizontal with shoulders behind hips.
- **A roll** — Rotation around A's longitudinal body axis, 0° at launch, 90° side-on to the mat, 180° face down at horizontal.
- **A hip** — Hip flexion from straight standing, positive bringing thigh toward chest.
- **A knee** — Knee flexion, 0° fully straight.
- **A shoulder** — Upper-arm elevation relative to torso, 0° alongside ribs, positive forward, negative behind.
- **A elbow** — Elbow flexion, 0° fully straight.
- **A pelvis Y** — Height of hip joint centre above the mat.
- **A boot Y** — Height of the centre of each sole above the mat.
- **B torso** — Tilt from upright in B's own facing direction, positive forward, negative backward.
- **B knee** — Knee flexion, 0° fully straight.
- **Notes** — Support, contact, direction of travel and secondary motion.

Paired values are near/far limbs as seen by the camera at setup. Single values apply to both limbs. During the twist, preserve anatomical limb identity. Contact positions take precedence over approximate joint angles.

| Sheet frame | A torso | A roll | A hip | A knee | A shoulder | A elbow | A pelvis Y | A boot Y | B torso | B knee | Notes |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| 1 | 12 | 0 | 35/−12 | 30/20 | −25/45 | 85 | 0.97 | 0.06/0 | 5 | 15 | Begin approach, pelvis centres 2.55 m apart |
| 6 | 18 | 0 | 25/−18 | 42/60 | −30/55 | 85 | 0.90 | 0/0.24 | 5 | 15 | Near foot takes weight, far leg swings through |
| 11 | 16 | 0 | −10/42 | 25/48 | 45/−20 | 80 | 0.97 | 0/0.24 | 5 | 15 | Accelerate into final stride |
| 14 | 20 | 0 | 35/30 | 50/42 | −25 | 50 | 0.86 | 0.08/0 | 5 | 15 | Far foot plants, near foot closes quickly |
| 16 | 24 | 0 | 55 | 72 | −42 | 35 | 0.76 | 0 | 5 | 15 | Deepest compression, no pause |
| 18 | 5 | 0 | 22 | 28 | 58 | 45 | 0.97 | 0.03 | 5 | 15 | Drive through both feet, heels rising |
| 19 | −8 | 0 | 12 | 12 | 90 | 50 | 1.06 | 0.07 | 5 | 15 | Toe-off, pelvis centres about 1.45 m apart |
| 22 | −31 | 3 | 78 | 95 | 105 | 75 | 1.23 | 0.62/0.57 | 5 | 15 | Both knees whip upward, shoulders drop back |
| 24 | −53 | 5 | 95 | 112 | 90 | 90 | 1.34 | 0.94/0.89 | 5 | 15 | Tightest airborne tuck, heels close to seat |
| 26 | −71 | 7 | 62 | 78 | 60 | 75 | 1.41 | 1.25/1.19 | 5 | 15 | Both knees begin opening rapidly |
| 27 | −79 | 8 | 34 | 44 | 40 | 55 | 1.44 | 1.40/1.34 | 5 | 15 | Soles square to chest, 0.12 m short |
| 28 | −84 | 8 | 18 | 20 | 25 | 40 | 1.46 | 1.50/1.44 | 5 | 15 | **Both boots strike B's upper chest** |
| 30 | −88 | 10 | 7 | 6 | 10 | 25 | 1.47 | 1.52/1.46 | −13 | 22 | **Maximum extension**, B's shoulders snap back |
| 32 | −91 | 24 | 15 | 22 | 15/35 | 30/45 | 1.45 | 1.44/1.36 | −25 | 30 | Boots clear, near shoulder turns toward mat |
| 34 | −93 | 45 | 24 | 35 | 25/55 | 40/60 | 1.39 | 1.31/1.21 | −37 | 38 | A draws near elbow inward, B loses footing |
| 38 | −94 | 90 | 22 | 45 | 45/75 | 65/75 | 1.20 | 1.05/0.86 | −54 | 45 | A passes through side-lying orientation |
| 42 | −92 | 135 | 12 | 35 | 70/85 | 75/85 | 0.91 | 0.81/0.66 | −69 | 50 | A opens chest toward mat, hands coming underneath |
| 46 | −90 | 168 | 5 | 25 | 85 | 65 | 0.51 | 0.55/0.48 | −82 | 55 | A's palms approach mat, B tucks chin |
| 48 | −89 | 178 | 4 | 30 | 90 | 90 | 0.31 | 0.48/0.43 | −87 | 58 | **A's palms and forearms take weight** |
| 49 | −90 | 180 | 0 | 35 | 85 | 108 | 0.20 | 0.46/0.42 | −89 | 60 | **B's shoulder blades land**, A's chest lowers |
| 50 | −90 | 180 | 0 | 40 | 80 | 115 | 0.15 | 0.48/0.44 | −90 | 62 | A's chest and thighs settle, B's pelvis follows |
| 53 | −87 | 180 | 5 | 48 | 75 | 105 | 0.17 | 0.52/0.48 | −86 | 54 | Small independent rebounds, A lifts his head |
| 57 | −81 | 180 | 20 | 65 | 80 | 85 | 0.24 | 0.44/0.38 | −89 | 35 | A pushes chest clear, draws near knee underneath |
| 62 | −65 | 165 | 75/35 | 105/85 | 85 | 55 | 0.37 | 0.12/0.19 | −90 | 18 | A pivots on hands and far knee, B's heels land |
| 68 | −38 | 130 | 105/60 | 110/120 | 60/75 | 40/60 | 0.48 | 0/0.12 | −88 | 15 | Near foot plants, A turns back toward B |
| 74 | 18 | 0 | 95/55 | 105/125 | 40/35 | 55 | 0.57 | 0/0.08 | −86 | 18 | Half-kneeling facing B, hands leave mat |
| 80 | 25 | 0 | 72/40 | 82/70 | 30/40 | 70 | 0.72 | 0/0 | −89 | 14 | Drive upward through near foot |
| 88 | 12 | 0 | 30/18 | 35/28 | 30/45 | 85 | 0.92 | 0/0 | −90 | 12 | A regains guard, B holds chest |
| 96 | 6 | 0 | 15/10 | 20/16 | 35/45 | 95 | 0.98 | 0/0 | −90 | 10 | A recovered, B down |

The roll column describes the airborne twist through frame 50. During recovery blend the roll into a ground-supported turn toward B, using world-space shoulder and pelvis targets to avoid spinning around an upright spine.

Keep A's boots approximately 0.24 m apart laterally, with the near boot 0.06 m higher at impact. Preserve a clear silhouette for both soles from the 15° camera angle.

## 3. Contacts

| Sheet frames | Contact |
| --- | --- |
| 1–13 | A alternates running foot contacts, near foot supporting frames 6–11. |
| 14–15 | A's far foot plants for takeoff, near foot coming alongside. |
| 16–19 | Both feet compress against mat, heels rise and toes release together. |
| 20–27 | A completely airborne. B remains planted. |
| 28–30 | Both soles against B's upper pectorals, one on either side of sternum. |
| 31–33 | Boots separate, B rocks onto heels and loses support. |
| 34–47 | Both men airborne, moving apart. |
| 48–49 | A's palms meet mat, elbows bend and forearms lower under load. |
| 49–50 | B's shoulder blades, then pelvis meet mat. |
| 50–56 | A's chest, abdomen and upper thighs supported by mat, hands beside shoulders. |
| 57–67 | A pushes through palms, brings knees underneath and begins turning. |
| 62–96 | B's heels settle, upper back and pelvis remain grounded. |
| 68–74 | A's near sole and far knee support recovery, hands release progressively. |
| 75–80 | A's far knee clears mat, far foot plants behind near foot. |
| 80–96 | A rises on both feet and restores fighting stance. |

All grips remain **0** throughout. Neither wrestler catches the other's limbs.

## 4. Impact

- **Frame 28.** Both soles strike B's upper pectorals together, approximately 1.44–1.50 m above the mat. Keep the toes clear of the throat.
- **Frame 30.** A reaches maximum extension with 6° remaining knee flexion. B's shoulders recoil sharply while his pelvis initially lags.
- **Frame 32.** Visible separation. A's forward travel is checked and his twist accelerates. B continues backward.
- **Frame 48.** A receives his landing through bending arms, distributing the load across palms and forearms.
- **Frame 49.** B's shoulder blades and upper thoracic back land first, chin tucked and head clear.
- **Frame 50.** B's pelvis lands as A's chest and thighs settle against the mat.
- **Frame 62.** B's heels complete the fall while A is already pushing himself up.

## 5. The failures that would make it look wrong

1. **It looks identical to the ordinary dropkick.** Compress the approach and fire both legs from the tight tuck over frames 24–30. Give A the twisting face-down landing.
2. **One boot leads the strike.** Both soles arrive on frame 28 and reach full extension together.
3. **A rotates away before hitting.** Keep roll below 10° through first contact. The conspicuous twist follows the kick.
4. **The kick becomes a sustained shove.** Release immediately after frame 30 and show daylight by frame 32.
5. **B anticipates the blow.** Hold his stance through frame 28, then drive shoulders backward before hips and feet.
6. **A twists as a rigid cylinder.** Lead with the near shoulder, draw that elbow inward and let the pelvis and boots follow progressively.
7. **Either man lands on his head or locked arms.** A bends his elbows before chest contact. B tucks his chin and lands across his shoulder blades.
8. **A floats, bounces upright or spins in place during recovery.** Accelerate the descent, establish hand and knee support, then plant one foot before rising.