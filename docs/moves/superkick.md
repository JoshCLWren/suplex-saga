## 1. Summary

A shuffles his rear foot underneath him, turns side-on and chambers his leading left knee high for a [superkick](https://en.wikipedia.org/wiki/Professional_wrestling_strikes#Superkick).  
Keep the sudden extension and withdrawal of `quick_jabs`, replacing the punch with a heel driven diagonally upward into B's chin.  
B's head snaps back, his chest opens and his legs give way as A retracts the boot and recovers his stance.

## 2. Master keyframe table

Sheet frames at 60 fps. All angles in degrees. Both men start left foot forward, A facing right, B facing left. A's kicking leg is nearest the camera.

- **Sheet frame** — Time at 60 fps.
- **A torso** — Tilt from upright, positive toward B, negative away.
- **A hips** — Pelvis rotation from starting stance, positive bringing the left hip forward.
- **A chest** — Chest rotation from starting stance, positive bringing the left shoulder forward.
- **A thigh** — Left thigh elevation in world space, 0° hanging down, 90° horizontal toward B.
- **A knees** — Left/right knee flexion, 0° fully straight.
- **A pivot** — Right foot outward rotation from its starting direction, toes turning away from B.
- **A heel** — Height of the striking heel above the mat in cm.
- **B torso** — Tilt from upright, positive toward A, −90° lying on his back.
- **B head** — Neck extension relative to torso, positive chin upward, negative tucked.
- **B knees** — Left/right knee flexion, 0° fully straight.
- **B hips** — Height of the pelvis center above the mat in cm.

| Sheet frame | A torso | A hips | A chest | A thigh | A knees | A pivot | A heel | B torso | B head | B knees | B hips | Notes |
| ------------: | ------: | -----: | ------: | ------: | ------: | ------: | -----: | ------: | -----: | ------: | -----: | ----- |
| 1 | 6 | 0 | 0 | 22 | 18/22 | 0 | 0 | 6 | -6 | 18/22 | 96 | Both in guard |
| 6 | 9 | 4 | 2 | 25 | 26/30 | 0 | 0 | 6 | -6 | 18/22 | 96 | A dips, weight onto lead foot |
| 10 | 6 | 12 | 7 | 24 | 24/38 | 25 | 0 | 6 | -6 | 18/22 | 96 | Right foot shuffles forward |
| 14 | 0 | 24 | 14 | 30 | 34/30 | 55 | 5 | 6 | -6 | 18/22 | 96 | Right foot takes weight, left heel lifts |
| 18 | -9 | 38 | 22 | 65 | 85/25 | 82 | 40 | 6 | -6 | 18/22 | 96 | Left knee rises sharply |
| 22 | -19 | 50 | 30 | 103 | 112/22 | 105 | 75 | 6 | -6 | 18/22 | 96 | Tight chamber, heel beneath knee |
| 24 | -25 | 56 | 34 | 119 | 102/19 | 115 | 96 | 6 | -6 | 18/22 | 96 | Hip drives forward, knee leads |
| 26 | -32 | 61 | 38 | 131 | 68/16 | 125 | 128 | 6 | -6 | 18/22 | 96 | Boot accelerates toward chin |
| 28 | -38 | 65 | 41 | 135 | 32/13 | 130 | 153 | 6 | -6 | 18/22 | 96 | Heel just short of jaw |
| 30 | -41 | 68 | 43 | 134 | 10/12 | 132 | 163 | 6 | -6 | 18/22 | 96 | **Impact**, heel meets chin |
| 32 | -42 | 69 | 44 | 133 | 6/12 | 132 | 166 | 2 | 10 | 16/24 | 96 | Maximum reach, B's head snaps back |
| 34 | -39 | 65 | 40 | 130 | 25/15 | 130 | 156 | -5 | 23 | 14/27 | 95 | Boot separates, shoulders recoil |
| 36 | -33 | 58 | 35 | 120 | 57/19 | 124 | 132 | -15 | 27 | 12/31 | 93 | A folds knee, B's chin highest |
| 40 | -22 | 45 | 26 | 94 | 95/23 | 105 | 76 | -29 | 16 | 14/42 | 85 | Rechamber, B loses balance |
| 44 | -12 | 32 | 17 | 65 | 78/26 | 78 | 43 | -43 | 2 | 23/53 | 72 | B's arms spread, hips drop |
| 48 | -3 | 19 | 9 | 39 | 48/27 | 48 | 17 | -58 | -12 | 34/60 | 55 | B tucks chin, feet slip forward |
| 52 | 5 | 8 | 4 | 24 | 24/25 | 22 | 0 | -72 | -20 | 40/56 | 35 | A plants left foot, B's heels lift |
| 56 | 8 | 3 | 1 | 25 | 26/27 | 8 | 0 | -86 | -24 | 35/46 | 19 | B's upper back reaches mat |
| 58 | 7 | 1 | 0 | 23 | 22/24 | 3 | 0 | -90 | -20 | 29/38 | 13 | Pelvis lands, legs kick upward |
| 62 | 6 | 0 | 0 | 22 | 18/22 | 0 | 0 | -86 | -14 | 22/30 | 16 | Small rebound, A back in guard |
| 68 | 6 | 0 | 0 | 22 | 18/22 | 0 | 0 | -90 | -7 | 15/22 | 13 | B's heels drop, arms settle |
| 76 | 6 | 0 | 0 | 22 | 18/22 | 0 | 0 | -90 | -3 | 8/15 | 13 | A ready again, B flat on his back |

Start with the foot spacing of `quick_jabs`. A's right foot advances approximately 35–40 cm during the shuffle, passing behind the left foot in depth. Set the distance between men from frame 30, preserving leg lengths.

At extension, hike A's left hip approximately 12–16° above the right. Turn the left knee slightly downward and pull the toes back toward the shin, presenting the heel with the boot nearly sideways. Use the heel heights as placement targets and solve the leg against the actual rig.

A's left arm sweeps down and backward beside his kicking thigh. His right arm opens behind him for balance. Keep his chin tucked and eyes on B throughout the lean. B's hands start below chin height and trail behind his shoulders during recoil.

## 3. Contacts

| Sheet frames | Contact |
| ------------ | ------- |
| 1–6 | Both men's feet planted, A loading his left leg. |
| 7–12 | A's right foot leaves the mat and shuffles forward, left sole supporting him. |
| 13–14 | A's right forefoot plants beneath his pelvis, left toes push off. |
| 15–29 | A supported entirely by his right foot, pivoting on the ball before settling the heel. |
| 1–39 | B's feet planted, weight transferring rearward after impact. |
| 30–32 | A's left heel and adjacent sole meet the front and underside of B's chin. |
| 33–76 | No further contact between the men. |
| 33–51 | A remains on his right foot while retracting the kick and reversing the pivot. |
| 40–47 | B's lead heel slides toward A, rear foot briefly carrying most of his weight. |
| 48–51 | B rolls onto both heels as his pelvis falls backward. |
| 52–55 | B's feet leave the mat, arms spreading to either side. |
| 52–76 | A's left foot replants, both feet supporting him through recovery. |
| 56–57 | B's shoulder blades and outspread forearms contact the mat. |
| 58–76 | B's pelvis joins his upper back on the mat, with a small rebound. |
| 66–70 | B's heels return to the mat one after the other. |

All grips remain **0** throughout.

## 4. Impact

- **Frame 28.** Leave approximately 8–12 cm between the heel and B's chin.
- **Frame 30.** The heel strikes the point of B's chin approximately 1.63 m above the mat, travelling forward and upward.
- **Frame 32.** B's chin rises and retreats approximately 5–7 cm with the boot. A reaches maximum extension.
- **Frame 34.** Clear separation. B's head continues backward as his chest begins to follow.
- **Frame 36.** Maximum neck extension. B's pelvis still trails his shoulders.
- **Frame 56.** B lands across both shoulder blades first, chin tucked clear of the mat.
- **Frame 58.** B's pelvis lands, sending his bent legs briefly upward.
- **Frames 66–70.** The heels land separately, completing the knockdown.

## 5. The failures that would make it look wrong

1. **It reads as a big boot.** Show the sideways shuffle, tight knee chamber, pronounced counterlean and explosive heel extension.
2. **It reads as a roundhouse.** Drive the heel toward the chin along a rising line. Avoid sweeping the shin across B's face.
3. **The kicking leg rises already straight.** Keep over 100° of knee flexion through the chamber, then unfold rapidly.
4. **A's supporting knee twists or his foot slides.** Pivot the supporting foot with the pelvis and keep the knee tracking over the toes.
5. **The kick becomes a push.** Limit contact to frames 30–32 and immediately fold the knee.
6. **B anticipates the kick or falls as a rigid plank.** Head first, shoulders second, pelvis last.
7. **The boot misses, penetrates the jaw or stretches the leg.** Match the heel to the moving chin and check the silhouette from the game camera.
8. **B lands on his skull or everything hits together.** Tuck the chin before landing and stagger the shoulder blades, pelvis and heels.