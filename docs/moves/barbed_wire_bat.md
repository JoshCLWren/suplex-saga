## 1. Summary

Stylized spiral-painted bat reads as a club silhouette with decorative zigzag spiral, held in two hands.  
Longer cartoony pause and star-shaped impact overlay. The spiral is painted decoration only.  
A recovers with prop attached while B finishes down.

## 2. Master keyframe table

Sheet frames at 60 fps. All angles in degrees. A (red) faces screen right, B (blue) faces screen left, both approximately 1.85 m tall; side-on camera turned slightly toward front. These are pose values for a stylized 16-bit game, not real prop mechanics.

- **Sheet frame** — Elapsed animation frame at 60 fps.
- **A torso** — Pelvis-to-shoulder tilt, positive toward B, negative away.
- **A knees** — Shared knee flexion, 0° straight.
- **A shoulder** — Prop-holding upper-arm elevation relative to torso, 0° hanging, 90° forward.
- **A elbow** — Prop-holding elbow flexion, 0° straight.
- **Prop** — Screen-plane angle of the art's long axis (or disc diameter), 0° horizontal, positive counterclockwise.
- **B torso** — Tilt from upright, positive toward A, negative away, −90° is the down pose.
- **B knees** — Shared knee flexion, 0° straight.
- **B pose** — Symbolic game-art state for upper-body pose: guard, recoil, falling, or mat-rest.
- **Notes** — Pose, silhouette and timing.

| Sheet frame | A torso | A knees | A shoulder | A elbow | Prop | B torso | B knees | B pose | Notes |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- |
| 1 | 7 | 20 | 28 | 73 | -30 | 5 | 15 | guard | Starting pose; club silhouette with decorative zigzag spiral visible |
| 10 | 4 | 24 | 50 | 80 | 35 | 5 | 16 | guard | Transition pose; prop anchor retained |
| 20 | -6 | 28 | 118 | 76 | 102 | 2 | 20 | guard | Clear anticipation silhouette |
| 28 | 6 | 28 | 82 | 86 | 18 | -8 | 30 | guard | Staged guard-contact cue; impact graphic |
| 30 | 4 | 30 | 84 | 90 | 40 | -20 | 38 | recoil | Cartoon recoil; guard clears |
| 42 | 8 | 26 | 50 | 80 | -10 | -38 | 50 | falling | Blue recoils while red resets |
| 56 | 5 | 20 | 28 | 73 | -30 | -90 | 25 | mat-rest | Blue settles on the mat |
| 70 | 7 | 20 | 28 | 73 | -30 | -90 | 12 | mat-rest | Red recovered, blue down |

## 3. Contacts

- Frames 1–70: Both hands hold the prop's art anchors at 1.0; mirror the holding-arm pose, retaining each anchor. No prop detachment. A remains in ordinary standing support throughout, weight shown by the knee pose.
- Frames 1–26: A and B remain separated; B's forearms are in readable cartoon protective guard, with hands around chest level in screen space.
- Frames 28–29: apparent prop/guard contact is a single stylized cue, with an impact overlay. No mesh intersection or other prop/body contact.
- After 29: keep prop clear of B while both finish their reaction. B settles on the game mat in a broad back-down pose.

## 4. Impact

Frame 28: B's guard receives the game hit; impact flash and sound marker coincide. Frame 30: B's torso recoils while the prop clears the guard. B's shoulders and back contact the mat before settling; no head-first drop. A recovers with the prop visibly attached.

## 5. The failures that would make it look wrong

1. Prop silhouette obscured: keep club silhouette with decorative zigzag spiral readable in the camera view.
2. Prop detaches, clips or changes length: preserve its rigid art anchor.
3. Guard cue and blue's reaction out of sync: put the impact overlay on frame 28, then recoil.
4. Impact pose held too long: one brief visual beat, then clear the prop.
5. Prop motion continues after red recovers or blue snaps to neutral instead of finishing the authored reaction.
