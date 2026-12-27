## 1. Summary

A [spike DDT](https://en.wikipedia.org/wiki/DDT_%28professional_wrestling%29) traps B's head in a front facelock, lifts his feet clear and drops him almost vertically onto his crown.  
A falls backward sharply, carrying B's head down beside his ribs while B's hips and boots whip upward.  
B stops headfirst for an instant, then folds forward onto his stomach as A releases him and sits up.

## 2. Master keyframe table

Sheet frames at 60 fps. All angles in degrees. A faces right, B faces left. A's left arm is nearest the camera.

- **A torso** — Pelvis-to-shoulder tilt from upright, positive forward and negative backward.
- **B torso** — Pelvis-to-shoulder tilt from upright, 90° bent forward, 180° inverted, returning toward 90° when prone.
- **A knees** — Flexion of near/far knees, 0° straight. A single value applies to both.
- **B hips** — Flexion between torso and thighs, 0° straight, 90° folded at the waist.
- **B knees** — Flexion of both knees, 0° straight. Allow the far leg to trail by 2 frames.
- **A elbow** — Flexion of the left facelock arm, 0° straight.
- **B crown** — Vertical clearance between the top of B's skull and the mat, in centimetres. Use as a position target.
- **Notes** — Foot placement, free limbs, weight shifts and secondary motion.

| Sheet frame | A torso | B torso | A knees | B hips | B knees | A elbow | B crown | Notes |
| -----------: | ------: | ------: | ------: | -----: | ------: | ------: | ------: | ----- |
| 1 | 10 | 20 | 15 | 15 | 15 | 35 | 178 | Standing tie-up, staggered feet |
| 6 | 15 | 42 | 20 | 35 | 20 | 65 | 156 | A draws B's head down and toward his near side |
| 12 | 20 | 70 | 25 | 60 | 25 | 100 | 118 | B's head passes under A's left armpit |
| 18 | 18 | 85 | 30 | 75 | 25 | 120 | 98 | Facelock closes, A's right hand takes B's near waistband |
| 24 | 24 | 88 | 50 | 80 | 40 | 125 | 87 | A steps close, B's hands against A's hip and flank |
| 28 | 28 | 90 | 65 | 85 | 55 | 125 | 78 | Deepest compression, both sets of boots planted |
| 31 | 20 | 94 | 45 | 75 | 40 | 125 | 85 | A straightens his legs, B pushes off |
| 34 | 8 | 102 | 25 | 60 | 25 | 120 | 94 | B's heels rise, A draws B's pelvis upward |
| 36 | 0 | 112 | 15 | 48 | 25 | 120 | 98 | B airborne, knees trailing behind hips |
| 38 | -8 | 123 | 20/15 | 38 | 30 | 120 | 96 | A commits backward, B's pelvis rises past A's waist |
| 40 | -18 | 134 | 30/20 | 30 | 35 | 120 | 89 | A slides near heel forward, releases waistband |
| 42 | -32 | 145 | 38/30 | 24 | 35 | 118 | 76 | A drops his hips, B's boots sweep upward |
| 44 | -48 | 155 | 45/35 | 18 | 30 | 115 | 58 | A's free arm opens, B's hands come away |
| 46 | -65 | 164 | 48/40 | 12 | 25 | 110 | 36 | B's shoulders descend almost straight down |
| 48 | -80 | 171 | 45/38 | 8 | 20 | 105 | 12 | A's seat reaches mat, B's boots still climbing |
| 49 | -85 | 174 | 42/35 | 7 | 18 | 100 | 5 | Last clear silhouette before contact |
| 50 | -89 | 176 | 40/35 | 5 | 15 | 95 | 0 | **Impact**, B's crown first, A's back lands |
| 51 | -90 | 177 | 38/32 | 8 | 20 | 85 | 0 | B's shoulders bunch, hips finish rising |
| 52 | -88 | 173 | 35/30 | 15 | 28 | 70 | 2 | A opens facelock, B recoils through upper spine |
| 54 | -84 | 163 | 30/28 | 28 | 42 | 50 | 5 | B's hips tip back toward his starting side |
| 57 | -86 | 146 | 25/25 | 42 | 55 | 35 | 9 | B folds, arms spreading beside head |
| 60 | -89 | 125 | 20/25 | 48 | 65 | 25 | 10 | B's forearms meet mat, knees descend rapidly |
| 63 | -90 | 105 | 20/25 | 35 | 70 | 20 | 7 | B's chest and knees land, boots still raised |
| 66 | -88 | 92 | 20/30 | 15 | 55 | 25 | 6 | B's abdomen and pelvis settle, head turned aside |
| 70 | -82 | 88 | 25/40 | 5 | 30 | 35 | 8 | Small chest rebound, A draws far foot in |
| 76 | -68 | 90 | 35/60 | 0 | 10 | 50 | 5 | B's boots settle, A props himself on right elbow |
| 84 | -38 | 90 | 45/80 | 0 | 5 | 40 | 5 | A sits up, B brings near hand toward his head |
| 94 | -5 | 91 | 65/95 | 5 | 10 | 35 | 6 | A turns away onto one knee, B remains prone |
| 106 | 25 | 90 | 85/110 | 0 | 5 | 30 | 5 | A plants near boot, far knee down |
| 118 | 15 | 90 | 40/50 | 0 | 5 | 25 | 5 | A rises, hands returning to guard |
| 128 | 8 | 90 | 15 | 0 | 5 | 40 | 5 | A recovered in fighting stance, B down |

## 3. Contacts

A's left upper arm lies across the back of B's neck, left forearm beneath B's jaw. B's head stays on the camera side of A's ribs. A's right hand reaches across to B's near waistband.

Grip values are contact weights from 0 to 1. Interpolate between keys.

| Sheet frame | A facelock | A waistband | B hands on A |
| -----------: | ---------: | ----------: | -----------: |
| 1 | 0 | 0 | 0.5 |
| 6 | 0.3 | 0 | 0.5 |
| 12 | 0.8 | 0.2 | 0.6 |
| 18–34 | 1 | 1 | 0.7 |
| 36 | 1 | 0.9 | 0.6 |
| 38 | 1 | 0.5 | 0.5 |
| 40 | 1 | 0 | 0.3 |
| 44 | 1 | 0 | 0 |
| 48 | 0.9 | 0 | 0 |
| 50 | 0.7 | 0 | 0 |
| 51 | 0.4 | 0 | 0 |
| 52 | 0.1 | 0 | 0 |
| 54–128 | 0 | 0 | 0 |

- **Frames 1–12.** Standing collar-and-elbow tie-up converts into the facelock.
- **Frames 12–50.** B's temple stays against A's left flank. Keep the skull visible beneath the arm.
- **Frames 1–35.** B's boots contact the mat, finishing on the toes. Both feet clear by frame 36.
- **Frames 1–48.** A retains ground contact through his feet, shifting onto his heels during the fall.
- **Frames 48–76.** A's seat lands first, followed by his back at frame 50. His right palm slaps the mat beside him.
- **Frames 50–51.** B's crown contacts the mat briefly. Release the head constraint as the torso recoils.
- **Frames 60–66.** B's forearms, chest, knees, abdomen and pelvis make successive contacts.
- **Frames 76–128.** B remains prone. A transfers support from elbow to palm, then knee and boots to stand.

## 4. Impact

- **Frame 50. B's crown is the first part of B to touch the mat.** His neck is nearly aligned with his torso, hips above shoulders, boots high and slightly behind the hips.
- **Frames 50–51.** Give the crown a sharp stop lasting 2 frames. Sell compression through elevated shoulders and a slight rounding of the upper back. Keep the skull rigid and above the floor plane.
- **Frames 52–57.** B's head rebounds a few centimetres while his hips fall back toward his original side. His knees fold after his shoulders recoil.
- **Frames 60–66.** A smaller, secondary impact spreads across B's front. His face turns aside as his chest settles.
- **Frames 70–76.** B's boots fall last. A has already begun recovering.

## 5. The failures that would make it look wrong

1. **B lands face-first or chest-first.** The crown must visibly lead, with B nearly inverted at impact.
2. **It becomes a suplex.** B's hips never travel over A's head. His legs fall back toward his starting side.
3. **A lifts B overhead and holds him.** The short lift flows immediately into the backward drop. Maximum inversion occurs at impact.
4. **B's head escapes the facelock early.** Preserve the moving head-to-flank contact until the final descent.
5. **A's arm or torso hides the impact.** Keep B's head on the camera side, with a readable gap beneath the crown through frame 49.
6. **B balances on his head or his neck telescopes.** Limit crown contact to 2 frames and distribute the recoil through shoulders, spine and hips.
7. **B falls like a rigid board.** Hips rise ahead of boots, knees fold during recoil, boots settle last.
8. **Both men bounce and recover together.** A takes a shallow back rebound and sits up while B completes a much larger collapse and stays down.