## 1. Summary

A catches B running in, scoops him sideways and swings him around his waist, using B's momentum to carry him through an inversion.  
Change `body_slam` by replacing the stationary lift with a continuous circular sweep, B passing across A's front, behind him and back into view.  
A catches B face-up across his front and drops to one knee, driving B's back into the mat before rising over him.

## 2. Master keyframe table

Sheet frames at 60 fps. All angles in degrees. Both wrestlers approximately 1.85 m tall. A starts facing screen right, B running screen left. Use the kneeling finish in `src/data/moves/real/slams.ts`, consistent with the [tilt-a-whirl mat slam](https://en.wikipedia.org/wiki/Professional_wrestling_throws#Tilt-a-whirl_mat_slam).

- **Sheet frame** — Elapsed animation frame at 60 fps.
- **A torso** — Forward tilt from upright, negative backward.
- **A turn** — Continuous chest rotation around vertical, 0° facing screen right, 90° toward camera, 180° screen left, 360° screen right again.
- **A hips** — Pelvis centre height above mat in cm.
- **A knees** — Left/right knee flexion, 0° fully straight.
- **A elbows** — Left/right elbow flexion, left arm supporting B's thighs, right arm controlling his back.
- **B orbit** — Bearing of B's pelvis around A's pelvis, using the same continuous angular convention as A turn.
- **B radius** — Horizontal distance between pelvis centres in cm.
- **B torso** — Continuous forward turnover relative to B's rotating local frame, 0° upright, 90° face down, 180° inverted, 270° face up.
- **B hips** — Pelvis centre height above mat in cm.
- **B fold** — Hip flexion, 0° thighs aligned with torso.
- **B knees** — Knee flexion, 0° fully straight, average of both legs during the running entry.
- **B chin** — Neck flexion relative to torso, positive chin toward chest.

| Sheet frame | A torso | A turn | A hips | A knees | A elbows | B orbit | B radius | B torso | B hips | B fold | B knees | B chin | Notes |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| 1 | 8 | 0 | 97 | 12/15 | 40/40 | 0 | 190 | 14 | 96 | 20 | 35 | 0 | B running in, A opens guard |
| 8 | 15 | 5 | 90 | 28/32 | 35/45 | 4 | 128 | 18 | 94 | 24 | 42 | 0 | A widens stance, B takes long stride |
| 14 | 28 | 12 | 77 | 55/60 | 25/65 | 12 | 76 | 30 | 90 | 30 | 32 | 4 | First contact, A steps across B's path |
| 18 | 36 | 22 | 66 | 78/82 | 40/85 | 24 | 51 | 50 | 82 | 42 | 48 | 8 | A scoops thigh, B plants final foot |
| 21 | 38 | 32 | 62 | 85/88 | 55/95 | 36 | 42 | 68 | 80 | 50 | 52 | 12 | Deepest compression, B pushes off |
| 24 | 28 | 46 | 73 | 62/68 | 75/105 | 52 | 40 | 86 | 94 | 46 | 38 | 14 | Both B's feet clear, head passes screen left |
| 27 | 16 | 62 | 85 | 40/45 | 90/110 | 72 | 41 | 104 | 110 | 40 | 30 | 16 | B sweeps across foreground, legs trailing right |
| 30 | 5 | 82 | 94 | 22/28 | 105/105 | 95 | 42 | 124 | 127 | 34 | 26 | 18 | A faces camera, B's pelvis overtakes shoulders |
| 33 | -5 | 105 | 98 | 15/20 | 110/100 | 120 | 41 | 145 | 141 | 28 | 30 | 20 | B's boots sweep upward outside A's shoulder |
| 36 | -10 | 132 | 99 | 12/18 | 108/95 | 148 | 38 | 165 | 151 | 24 | 34 | 22 | B's head passes beside A's ribs |
| 38 | -10 | 151 | 98 | 15/18 | 105/95 | 168 | 37 | 180 | 154 | 22 | 32 | 22 | Brief inversion, boots highest |
| 40 | -8 | 171 | 97 | 18/22 | 100/95 | 189 | 38 | 194 | 152 | 20 | 28 | 20 | B passes to far side, A briefly foreground |
| 43 | -4 | 201 | 95 | 22/27 | 95/100 | 220 | 41 | 214 | 144 | 18 | 24 | 18 | B's legs descend, shoulders swing outward |
| 46 | 0 | 232 | 93 | 26/30 | 90/105 | 251 | 44 | 232 | 133 | 16 | 20 | 16 | B unfolds behind A, boots visible beyond silhouette |
| 49 | 4 | 262 | 91 | 30/34 | 88/108 | 280 | 46 | 247 | 122 | 14 | 20 | 14 | B rolls face-up, A redirects his waist |
| 52 | 6 | 291 | 90 | 32/36 | 90/105 | 308 | 45 | 258 | 114 | 12 | 22 | 14 | B reappears screen right, chest upward |
| 55 | 8 | 317 | 89 | 34/38 | 95/100 | 333 | 43 | 265 | 110 | 12 | 24 | 16 | A gathers B across his front, feet replant |
| 58 | 12 | 338 | 85 | 42/48 | 90/90 | 352 | 45 | 268 | 105 | 14 | 26 | 18 | B nearly level, A begins downward drive |
| 61 | 19 | 352 | 77 | 55/68 | 75/75 | 365 | 49 | 269 | 93 | 14 | 26 | 20 | A steps left foot forward, right knee folds |
| 64 | 28 | 360 | 66 | 72/92 | 55/58 | 374 | 56 | 268 | 74 | 12 | 24 | 22 | A extends arms, thigh support opens |
| 67 | 38 | 365 | 53 | 88/116 | 32/35 | 380 | 65 | 266 | 48 | 12 | 26 | 24 | B clear of A's legs, back grip releasing |
| 69 | 44 | 368 | 44 | 98/132 | 18/20 | 383 | 72 | 265 | 29 | 14 | 28 | 25 | B unsupported, A's right knee nearly down |
| 70 | 47 | 370 | 40 | 102/140 | 12/15 | 384 | 76 | 266 | 18 | 16 | 30 | 25 | **Impact**, B's shoulder blades strike |
| 72 | 50 | 370 | 37 | 106/145 | 18/22 | 385 | 79 | 270 | 12 | 22 | 38 | 24 | B's pelvis lands, A settles on right knee |
| 76 | 44 | 368 | 39 | 102/140 | 35/40 | 385 | 80 | 276 | 15 | 36 | 50 | 20 | B's shoulders rebound, boots kick upward |
| 82 | 32 | 365 | 43 | 95/130 | 50/55 | 385 | 80 | 272 | 12 | 26 | 38 | 15 | A straightens over planted foot, B settles |
| 88 | 23 | 362 | 50 | 88/115 | 55/60 | 385 | 80 | 270 | 11 | 12 | 20 | 8 | B's heels drop, A lifts right knee |
| 96 | 15 | 360 | 72 | 60/65 | 50/50 | 385 | 90 | 279 | 11 | 18 | 26 | 18 | A steps back, B curls up in pain |
| 106 | 8 | 360 | 94 | 20/24 | 45/45 | 385 | 105 | 274 | 11 | 10 | 16 | 10 | A regains guard, B's arms fall outward |
| 116 | 6 | 360 | 98 | 12/15 | 40/40 | 385 | 105 | 270 | 11 | 3 | 8 | 3 | A recovered, B flat on his back |

B's length runs approximately tangent to his orbit during the sweep. At frame 27 his head points screen left and his boots screen right. Reverse that relationship through the inversion. At frame 55 his head projects screen right and his boots screen left. Preserve this head-to-foot direction through landing.

Let A's pelvis lead his chest by 8–12° during acceleration. Alternate short pivot steps underneath the load. B's pelvis follows a small rising circle close to A, while his boots describe a much larger arc. Keep the orbital motion continuous through frame 55.

## 3. Contacts

Grip values are contact weights from 0 to 1. Interpolate between keys. Allow the supporting hands to slide as B turns.

| Sheet frame | A left arm beneath B's thigh | A right arm around B's back | B's right arm over A's shoulder | B against A's torso |
| ---: | ---: | ---: | ---: | ---: |
| 1–12 | 0 | 0 | 0 | 0 |
| 14 | 0.2 | 0.5 | 0.2 | 0.2 |
| 18 | 0.8 | 0.9 | 0.7 | 0.8 |
| 21–30 | 1 | 1 | 1 | 1 |
| 33 | 1 | 1 | 0.6 | 1 |
| 36 | 1 | 1 | 0 | 1 |
| 38–49 | 1 | 1 | 0 | 0.9 |
| 52–58 | 1 | 1 | 0 | 1 |
| 61 | 0.8 | 1 | 0 | 0.8 |
| 64 | 0.4 | 0.8 | 0 | 0.4 |
| 67 | 0 | 0.3 | 0 | 0 |
| 69–116 | 0 | 0 | 0 | 0 |

- **Frames 14–67.** A's left forearm scoops between B's thighs and cups the far upper thigh. Shift support toward the buttock during inversion, then slide outward beneath the thighs.
- **Frames 14–69.** A's right arm wraps behind B's lower ribs, migrating toward the shoulder blades as B returns face-up. Withdraw before impact.
- **Frames 14–36.** B's right arm drapes over A's left shoulder, then swings free as his boots rise.
- **Frames 18–67.** B's abdomen, flank and lower back successively roll against A's chest and waist. Keep A turning beneath the travelling contact.
- **Frames 1–23.** B runs in, plants his final foot at frame 18 and pushes off through the toes. Both feet airborne by frame 24.
- **Frames 18–55.** A drives through both legs, alternating supporting feet during the turn. Replant both soles by frame 55.
- **Frames 61–88.** A's left foot remains planted outside B's landing line. Right knee meets the mat at frame 71 and lifts by frame 88.
- **Frames 70–116.** B remains grounded through the rebound. A steps away during recovery, accounting for the increasing pelvis separation.

## 4. Impact

- **Frame 69.** B's shoulder blades remain approximately 12–15 cm above the mat. Chin tucked, shoulders level, pelvis slightly higher.
- **Frame 70.** Both shoulder blades and broad upper thoracic back strike first. Keep the skull clear and the remaining horizontal rotation small.
- **Frame 71.** B's middle back and outstretched forearms slap down. A's right knee reaches the mat beside him.
- **Frame 72.** B's pelvis lands. A reaches maximum forward compression, hands clear of B's back.
- **Frames 73–76.** B's shoulders rebound 5–8 cm, pelvis 2–3 cm. His knees rise and boots kick upward as A absorbs his own weight.
- **Frames 82–88.** B's back settles before his heels. His chin relaxes after the rebound.

## 5. The failures that would make it look wrong

1. **It reads as `body_slam`.** B must visibly sweep across the foreground, disappear partly behind A and emerge on the other side before the drive.
2. **It reads as an airplane spin.** B turns upside down during the orbit. His hips rise, boots whip overhead and chest returns face-up.
3. **B circles independently of A's hands.** Keep the thigh and back supports connected throughout the sweep, with A's feet turning beneath him.
4. **The inversion hangs.** Pass through vertical at frame 38 without stopping either the turnover or the orbit.
5. **A spins on two glued feet.** Alternate pivots, transfer weight and establish a stable forward foot before dropping the rear knee.
6. **B lands sideways, head-first or across A's knee.** Finish the turnover early, flatten both shoulders and leave a clear foreground landing lane.
7. **B moves like a rigid prop.** Let the pelvis lead, bend the hips and knees during acceleration, then allow the boots to overtake the hips.
8. **The finish floats or rebounds in unison.** Accelerate the final descent, stagger shoulders, pelvis and heels, and keep A kneeling while B rebounds.