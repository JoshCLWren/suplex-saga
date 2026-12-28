## 1. Summary

Sit-Out Jawbreaker is a sit-out three-quarter facelock jawbreaker (a Stunner), as specified in `src/data/moves/real/slams.ts`.  
A kicks B in the stomach, turns his back to him, hooks his head over the near shoulder and drops abruptly into a seated position.  
B's jaw stops against A's shoulder, his head springs backward and his whole body follows into a spectacular flat-back landing.

## 2. Master keyframe table

Sheet frames at 60 fps. All angles in degrees, distances in cm. A starts on the left facing right, B on the right facing left. A turns 180° to face left, bringing his right shoulder nearest the camera.

Compared with `ddt_spike`, replace the front facelock with a three-quarter facelock, eliminate the inversion and stop A's fall at the seated pose. B rebounds away from A onto his back.

- **Sheet frame** — Time at 60 fps.
- **A yaw** — Pelvis rotation from starting orientation, 180° facing away from B.
- **A torso** — Tilt from upright, positive forward in A's current facing direction, negative backward.
- **A pelvis** — Height of hip joint centres above the mat.
- **A knees** — Left/right knee flexion, 0° fully straight.
- **A elbow** — Right hooking arm flexion, 0° fully straight.
- **A shoulder** — Height of the top of A's right shoulder above the mat.
- **B torso** — Tilt from upright, positive toward A, −90° flat on his back.
- **B neck** — Extension relative to torso, positive chin upward, negative tucked.
- **B knees** — Average knee flexion, 0° fully straight.
- **B pelvis** — Height of hip joint centres above the mat.
- **B travel** — Horizontal displacement of B's pelvis away from A from the starting position.

| Sheet frame | A yaw | A torso | A pelvis | A knees | A elbow | A shoulder | B torso | B neck | B knees | B pelvis | B travel | Notes |
| ------------: | ----: | ------: | -------: | ------: | ------: | ---------: | ------: | -----: | ------: | -------: | -------: | ----- |
| 1 | 0 | 6 | 96 | 18/22 | 105 | 154 | 6 | −5 | 18 | 96 | 0 | Facing one another in guard |
| 8 | 0 | 4 | 95 | 22/24 | 95 | 153 | 6 | −5 | 18 | 96 | 0 | A steps into kicking range |
| 12 | 0 | −6 | 94 | 24/88 | 85 | 152 | 6 | −5 | 18 | 96 | 0 | A chambers right knee |
| 16 | 0 | −12 | 94 | 24/24 | 75 | 151 | 8 | −5 | 20 | 95 | 0 | **Right boot hits stomach** |
| 20 | 0 | −6 | 93 | 26/68 | 80 | 151 | 26 | −8 | 30 | 91 | 5 | B folds around the kick |
| 24 | 25 | 4 | 91 | 30/36 | 75 | 149 | 42 | −10 | 38 | 87 | 8 | A plants kicking foot and begins turn |
| 28 | 85 | 7 | 89 | 36/40 | 60 | 147 | 49 | −6 | 42 | 85 | 8 | A passes through quarter turn |
| 32 | 145 | 9 | 86 | 46/42 | 80 | 144 | 44 | 4 | 36 | 89 | 5 | Right arm reaches around B's head |
| 36 | 175 | 10 | 84 | 50/48 | 108 | 142 | 37 | 12 | 30 | 92 | 1 | B's jaw settles over shoulder |
| 40 | 180 | 8 | 88 | 40/38 | 125 | 146 | 34 | 16 | 24 | 94 | −3 | Facelock secured, brief upward pull |
| 42 | 180 | 6 | 89 | 38/36 | 128 | 147 | 33 | 17 | 22 | 95 | −4 | Highest locked pose |
| 46 | 180 | 5 | 83 | 54/52 | 128 | 141 | 38 | 18 | 36 | 90 | −6 | A throws both feet forward |
| 50 | 180 | 3 | 68 | 48/44 | 126 | 126 | 46 | 20 | 58 | 78 | −8 | Both men descending rapidly |
| 54 | 180 | 1 | 45 | 32/28 | 124 | 103 | 54 | 23 | 84 | 62 | −10 | B's knees approach mat |
| 56 | 180 | 0 | 29 | 22/18 | 122 | 87 | 59 | 25 | 104 | 52 | −11 | A's heels skim mat |
| 58 | 180 | −3 | 14 | 16/12 | 120 | 72 | 64 | 28 | 120 | 43 | −12 | **Seat lands, jaw strikes shoulder** |
| 60 | 180 | −7 | 13 | 12/10 | 108 | 69 | 66 | 30 | 126 | 40 | −12 | Maximum compression, knees touch |
| 62 | 180 | −5 | 15 | 10/8 | 80 | 73 | 55 | 32 | 115 | 44 | −8 | A releases, B's chin springs free |
| 66 | 180 | 2 | 15 | 12/10 | 45 | 73 | 28 | 30 | 88 | 57 | 4 | B's chest follows head upward |
| 70 | 180 | 7 | 14 | 16/12 | 30 | 72 | 2 | 22 | 60 | 68 | 20 | B drives off toes, arms flung wide |
| 74 | 180 | 10 | 14 | 22/16 | 25 | 71 | −24 | 12 | 42 | 75 | 39 | B airborne, chest arched |
| 78 | 180 | 12 | 14 | 28/20 | 32 | 71 | −48 | 2 | 32 | 77 | 58 | Pelvis reaches apex |
| 82 | 180 | 15 | 15 | 38/24 | 40 | 71 | −68 | −10 | 26 | 70 | 76 | B tucks chin, arms spread |
| 86 | 180 | 18 | 16 | 52/30 | 48 | 71 | −82 | −16 | 22 | 55 | 91 | Back nearly horizontal |
| 90 | 180 | 22 | 18 | 72/42 | 56 | 72 | −92 | −19 | 20 | 33 | 103 | Shoulder blades lead descent |
| 92 | 180 | 24 | 19 | 84/52 | 62 | 72 | −96 | −20 | 18 | 21 | 108 | **B's upper back hits mat** |
| 94 | 180 | 26 | 21 | 94/62 | 68 | 73 | −90 | −17 | 16 | 13 | 110 | Pelvis lands, boots still raised |
| 98 | 170 | 30 | 25 | 108/78 | 75 | 75 | −86 | −12 | 24 | 16 | 112 | Small torso rebound, heels slap down |
| 104 | 150 | 35 | 34 | 118/100 | 82 | 82 | −91 | −7 | 18 | 13 | 113 | A rolls onto one knee |
| 112 | 115 | 32 | 50 | 104/122 | 88 | 99 | −90 | −3 | 12 | 13 | 113 | A plants lead foot, B settles |
| 122 | 65 | 23 | 72 | 74/92 | 95 | 125 | −90 | 0 | 8 | 13 | 113 | A pushes upright and turns toward B |
| 134 | 15 | 12 | 90 | 36/42 | 105 | 147 | −90 | 0 | 8 | 13 | 113 | A regains balance |
| 144 | 0 | 6 | 96 | 18/22 | 110 | 154 | −90 | 0 | 8 | 13 | 113 | A recovered in guard, B down |

Treat heights as posing targets. Solve the locked shoulder-to-jaw contact first, adjusting B's hips, spine and knee flexion to preserve bone lengths.

At frame 40, place B's head approximately 15–20 cm toward the camera from A's spine. Keep B's cheek, jaw and nose visible beyond A's shoulder. A's right elbow points forward and slightly outward.

## 3. Contacts

A's right upper arm wraps around the side of B's head, right forearm behind the skull. A's left hand reinforces the right wrist. B's chin rests across the muscular top of A's right shoulder.

| Sheet frames | Right head grip | Left wrist grip | Jaw to shoulder | Contact |
| ------------ | --------------: | --------------: | --------------: | ------- |
| 1–15 | 0 | 0 | 0 | Both men standing independently |
| 16–18 | 0 | 0 | 0 | A's right sole against B's upper abdomen |
| 19–29 | 0 | 0 | 0 | Kick retracts, A turns beneath B's head |
| 30–35 | 0→0.8 | 0 | 0→0.6 | Right forearm gathers B's head |
| 36–40 | 0.8→1 | 0→1 | 0.6→1 | A closes the facelock |
| 41–58 | 1 | 1 | 1 | Head and shoulder descend together |
| 59–60 | 1→0.7 | 1→0.3 | 1 | Jaw compresses against shoulder |
| 61–62 | 0.7→0 | 0.3→0 | 1→0 | A opens both arms, B rebounds |
| 63–144 | 0 | 0 | 0 | Complete separation |

- **Frames 12–23.** A balances on his left foot. Right boot replants at frame 24.
- **Frames 24–42.** A pivots on the balls of his feet, finishing with his back close to B's chest.
- **Frames 36–58.** B's hands brace against A's upper arms, grip 0.4. Release completely by frame 62.
- **Frames 46–58.** A's feet swing forward together, heels contacting at frame 56 and buttocks at frame 58.
- **Frames 60–65.** B's knees briefly contact the mat, toes tucked underneath. Knees lift before toes leave at frame 71.
- **Frames 64–104.** A supports his seated recovery with his palms behind his hips, then transfers weight to his left hand and right knee.
- **Frames 92–144.** B's upper back, pelvis and heels land successively. His back remains on the mat after the rebound.

## 4. Impact

- **Frame 16.** A's right boot hits B's upper abdomen. B folds forward over the next 12 frames.
- **Frame 58. Primary impact.** A's buttocks strike the mat and abruptly arrest his descent. The underside of B's jaw takes the blow against A's right shoulder, approximately 72 cm above the mat.
- **Frames 58–60.** Hold the compressed silhouette for two frames. A's shoulder yields approximately 3 cm. B's knees reach the mat immediately afterward.
- **Frames 62–70.** B's chin leads the recoil, followed by his chest and pelvis. His arms fly outward as his feet push him backward.
- **Frame 92. Secondary impact.** B's shoulder blades make first contact on the flat-back landing. Keep his chin tucked and his skull clear.
- **Frames 94–98.** B's pelvis lands, followed by his heels. Give the torso a small independent rebound while A remains seated.

## 5. The failures that would make it look wrong

1. **It reads as a cutter.** A must land upright on his buttocks. B's jaw hits the shoulder and B rebounds backward.
2. **B's head disappears behind A.** Keep the facelock on the camera side and preserve a readable facial silhouette throughout the drop.
3. **The jaw floats above the shoulder.** Maintain the moving contact through frame 60, including the final compression.
4. **B falls forward onto his face.** The defining reaction is a violent backward recoil into a flat-back landing.
5. **A's arm becomes a stray stump above B's head.** Keep the elbow connected visibly to the shoulder, forearm wrapping behind the skull and both hands accounted for.
6. **B launches before the seated impact.** His head continues downward until the shoulder stops. Recoil begins only after compression.
7. **B flies backward as a rigid board.** Let the chin lead, chest arch, knees extend and pelvis follow before tucking for the landing.
8. **A bounces as high as B or stands immediately.** Keep A grounded in the seated pose through B's flight, then recover through a planted hand and knee.