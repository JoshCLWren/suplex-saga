## 1. Summary

A lifts B into the same upside-down balance as the vertical suplex, with B's ankles high above A's shoulders.  
Instead of holding still, A turns through one complete revolution, stepping under B as B's legs sweep around slightly behind the turn.  
A finishes facing his original direction and immediately falls backward, whipping B onto his upper back.

## 2. Master keyframe table

Sheet frames at 60 fps. All angles in degrees. A starts facing screen right, B facing left. Use the vertical suplex through frame 72, replacing its stationary hold with the turn below.

- **Sheet frame** — Elapsed animation frames, starting at 1.
- **A torso** — Pelvis-to-shoulder tilt from upright in A's local facing direction, positive forward, negative backward.
- **A hips** — Cumulative pelvis rotation around world vertical, positive turning A toward the camera first.
- **A chest** — Cumulative shoulder rotation around world vertical, measured from starting orientation.
- **A knees** — Left/right knee flexion, 0° fully straight.
- **B torso** — Pelvis-to-shoulder tilt in the rotating throw plane, 90° folded forward, 180° inverted, 270° face up.
- **B turn** — Cumulative rotation around world vertical from B's starting orientation, following A's turn.
- **B knees** — Left/right knee flexion, 0° fully straight.
- **B lean** — Outward tilt of B's inverted body from the shared turning axis, additional to forward tilt.
- **B neck** — Neck flexion relative to torso, positive chin tucked toward chest.

| Sheet frame | A torso | A hips | A chest | A knees | B torso | B turn | B knees | B lean | B neck | Notes |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| 1 | 10 | 0 | 0 | 15/15 | 45 | 0 | 20/20 | 0 | 5 | Approach |
| 8 | 15 | 0 | 0 | 20/20 | 65 | 0 | 25/25 | 0 | 10 | Front facelock |
| 16 | 20 | 0 | 0 | 25/25 | 80 | 0 | 30/30 | 0 | 12 | Waistband secured |
| 24 | 25 | 0 | 0 | 45/45 | 85 | 0 | 45/45 | 0 | 12 | A steps close |
| 32 | 30 | 0 | 0 | 70/70 | 90 | 0 | 60/60 | 0 | 12 | Deep compression |
| 36 | 28 | 0 | 0 | 75/75 | 90 | 0 | 65/65 | 0 | 12 | Hips underneath B |
| 40 | 20 | 0 | 0 | 55/55 | 95 | 0 | 45/45 | 0 | 10 | Both extend legs |
| 44 | 10 | 0 | 0 | 35/35 | 105 | 0 | 30/30 | 0 | 10 | B's heels rise |
| 48 | 0 | 0 | 0 | 20/20 | 118 | 0 | 25/25 | 0 | 8 | B airborne |
| 54 | -8 | 0 | 0 | 12/12 | 135 | 0 | 30/30 | 0 | 8 | B's hips climb |
| 60 | -12 | 0 | 0 | 8/8 | 150 | 0 | 25/25 | 0 | 8 | Pelvis above shoulder |
| 66 | -10 | 0 | 0 | 6/6 | 165 | 0 | 15/15 | 0 | 8 | Legs unfold |
| 72 | -6 | 0 | 0 | 5/5 | 177 | 0 | 8/8 | 0 | 8 | Establish inversion |
| 76 | -4 | -8 | -12 | 14/18 | 181 | -8 | 6/8 | 2 | 8 | Small counterturn, load right leg |
| 80 | -5 | 10 | 4 | 22/12 | 180 | 0 | 8/10 | 3 | 8 | Left foot opens into turn |
| 88 | -5 | 48 | 40 | 14/24 | 178 | 35 | 10/14 | 6 | 8 | Right foot travels around |
| 96 | -6 | 90 | 84 | 18/12 | 179 | 80 | 8/12 | 8 | 8 | First quarter, A faces camera |
| 104 | -5 | 138 | 130 | 12/22 | 181 | 125 | 12/8 | 9 | 8 | B's boots trail |
| 112 | -6 | 180 | 174 | 20/12 | 182 | 170 | 10/8 | 8 | 8 | Half turn, reversed silhouette |
| 120 | -5 | 228 | 220 | 12/22 | 179 | 215 | 8/12 | 9 | 8 | Maintain turning speed |
| 128 | -6 | 270 | 264 | 20/12 | 178 | 260 | 8/10 | 8 | 8 | A's back faces camera |
| 136 | -5 | 318 | 310 | 14/22 | 180 | 305 | 10/8 | 7 | 8 | Last travelling step |
| 144 | -6 | 356 | 350 | 22/16 | 183 | 346 | 8/6 | 4 | 10 | Brake through both knees |
| 148 | -9 | 360 | 362 | 25/22 | 186 | 360 | 8/8 | 1 | 12 | Feet set, B catches up |
| 152 | -16 | 360 | 360 | 20/20 | 191 | 363 | 10/10 | 0 | 14 | Commit backward |
| 156 | -28 | 360 | 360 | 25/25 | 200 | 361 | 12/14 | 0 | 16 | Hips drive forward |
| 160 | -42 | 360 | 360 | 32/32 | 213 | 360 | 16/18 | 0 | 18 | B sweeps overhead |
| 164 | -57 | 360 | 360 | 38/38 | 229 | 360 | 20/24 | 0 | 20 | Draped arm comes free |
| 168 | -72 | 360 | 360 | 45/45 | 246 | 360 | 26/30 | 0 | 24 | Grips opening |
| 171 | -83 | 360 | 360 | 50/50 | 259 | 360 | 32/36 | 0 | 28 | Upper back approaches mat |
| 173 | -88 | 360 | 360 | 54/54 | 266 | 360 | 36/40 | 0 | 30 | Head and elbows clear |
| 174 | -89 | 360 | 360 | 55/55 | 267 | 360 | 38/42 | 0 | 30 | **Impact**, B's shoulder blades |
| 177 | -90 | 360 | 360 | 58/58 | 270 | 360 | 45/50 | 0 | 24 | B's pelvis lands |
| 181 | -87 | 360 | 360 | 50/48 | 265 | 360 | 55/60 | 0 | 22 | B rebounds, legs kick up |
| 186 | -89 | 360 | 360 | 42/40 | 269 | 360 | 40/46 | 0 | 16 | B's heels drop |
| 194 | -85 | 360 | 360 | 45/40 | 270 | 360 | 24/32 | 0 | 10 | A starts sitting up |
| 206 | -52 | 365 | 375 | 65/48 | 260 | 360 | 30/40 | 0 | 24 | A props up, B curls in pain |
| 218 | -15 | 395 | 410 | 95/65 | 266 | 360 | 25/32 | 0 | 16 | A turns onto one knee |
| 230 | 32 | 450 | 465 | 100/85 | 269 | 360 | 18/26 | 0 | 10 | A plants forward foot |
| 242 | 18 | 510 | 525 | 48/35 | 270 | 360 | 12/20 | 0 | 6 | A rises toward B |
| 254 | 8 | 540 | 540 | 18/22 | 270 | 360 | 8/16 | 0 | 4 | A recovered facing B, B down |

Keep the turning axis close to A's supporting foot and beneath the combined weight. A's pelvis travels around a circle of approximately 10–15 cm radius. B's ankles describe a wider circle, approximately 25–35 cm radius.

Interpolate the turn continuously through 360°. Preserve the accumulated angles in Blender so the rotation cannot reverse through the shortest path. Let A's shoulders lead B's pelvis slightly, with another small delay at B's boots.

## 3. Contacts

Use the vertical suplex grips. A's left arm encircles B's neck, B's head sits under A's left armpit, A's right hand grips B's left waistband and B's left arm drapes over A's right shoulder.

| Sheet frames | Facelock | Waist grip | Draped arm | Contact |
| --- | ---: | ---: | ---: | --- |
| 1–8 | 0→1 | 0 | 0→0.8 | A draws B's head under his arm |
| 9–16 | 1 | 0→1 | 0.8→1 | Shoulder and waistband contacts established |
| 17–44 | 1 | 1 | 1 | Both men grounded, B rises onto toes |
| 45–72 | 1 | 1 | 1 | B leaves mat and inverts |
| 73–148 | 1 | 1 | 1 | All three contacts travel through the revolution |
| 149–156 | 1 | 1 | 1 | A falls backward |
| 157–164 | 1→0.9 | 1→0.9 | 1→0.3 | B's arm slides off shoulder |
| 165–168 | 0.9→0.6 | 0.9→0.5 | 0.3→0 | B opens both arms |
| 169–173 | 0.6→0 | 0.5→0 | 0 | A releases before landing |
| 174–254 | 0 | 0 | 0 | Independent reactions and recovery |

During frames 76–144, alternate short steps and supporting-foot pivots. Left foot sets at approximately 80, 96, 112, 128 and 144. Right foot sets at 88, 104, 120 and 136. Pivot on the ball of the supporting foot, allowing the heel to swing.

A plants both feet by frame 148, rocks onto his heels through frame 160 and lands across his back at 174–175. A braces on his right forearm at 194–206, transfers to his right palm and knee by 218, then pushes through his left foot to stand.

## 4. Impact

- **Frame 148.** The revolution finishes. B remains inverted above A, with a slight overshoot in his legs.
- **Frame 168.** B's upper back leads the descent. His chin tucks and his arms open approximately 45° away from his ribs.
- **Frame 173.** Leave 2–4 cm beneath B's shoulder blades. Keep the back of his skull visibly higher.
- **Frame 174.** B's shoulder blades and upper thoracic back strike first, nearly square across the mat.
- **Frame 177.** B's lower back and pelvis settle while his knees continue upward.
- **Frame 181.** B's shoulders rebound approximately 4–6 cm. A rebounds only 1–2 cm.
- **Frames 186–190.** B's heels land slightly apart in time, completing the impact.

## 5. The failures that would make it look wrong

1. **The cyclone disappears.** Show the entire revolution while B is inverted, including the reversed side-on silhouette at frame 112.
2. **B lands on his head or neck.** Keep his chin tucked and shoulder blades leading the descent.
3. **A spins on two glued-down feet.** Alternate visible steps, heel lifts and supporting-foot pivots under the load.
4. **B orbits independently of A.** Maintain the facelock, waistband and shoulder contacts throughout the turn.
5. **The rotation looks weightless.** Compress A's supporting knee, let B's boots trail and show A absorbing the final turn.
6. **B swings out horizontally.** Keep his hips above A's shoulders and limit outward lean to approximately 9°.
7. **The throw becomes a sideways slam.** Finish the revolution before committing to the backward suplex arc.
8. **Both men land and recover identically.** Stagger B's shoulders, pelvis and heels, give him the larger rebound and keep him down as A stands.