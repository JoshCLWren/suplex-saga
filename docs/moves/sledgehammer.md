## 1. Summary

Oversized cartoon hammer reads as a blocky head on long shaft, held in two hands.  
Long lift, big pause, exaggerated recoil; foam-style silhouette rather than real tool behavior.  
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
| 1 | 12 | 24 | 25 | 65 | -42 | 5 | 15 | guard | Starting pose; blocky head on long shaft visible |
| 14 | 8 | 29 | 55 | 72 | 25 | 5 | 17 | guard | Transition pose; prop anchor retained |
| 28 | -7 | 34 | 126 | 72 | 103 | 0 | 22 | guard | Clear anticipation silhouette |
| 38 | -3 | 31 | 118 | 78 | 92 | 0 | 24 | guard | Transition pose; prop anchor retained |
| 45 | 8 | 31 | 75 | 88 | 12 | -8 | 35 | guard | Staged guard-contact cue; impact graphic |
| 48 | 5 | 35 | 78 | 92 | 28 | -22 | 43 | recoil | Cartoon recoil; guard clears |
| 60 | 10 | 30 | 40 | 85 | -18 | -48 | 50 | falling | Blue recoils while red resets |
| 76 | 8 | 24 | 25 | 65 | -42 | -90 | 30 | mat-rest | Blue settles on the mat |
| 94 | 8 | 22 | 25 | 65 | -42 | -90 | 12 | mat-rest | Red recovered, blue down |

## 3. Contacts

- Frames 1–94: Both hands hold the prop's art anchors at 1.0; mirror the holding-arm pose, retaining each anchor. No prop detachment. A remains in ordinary standing support throughout, weight shown by the knee pose.
- Frames 1–43: A and B remain separated; B's forearms are in readable cartoon protective guard, with hands around chest level in screen space.
- Frames 45–46: apparent prop/guard contact is a single stylized cue, with an impact overlay. No mesh intersection or other prop/body contact.
- After 46: keep prop clear of B while both finish their reaction. B settles on the game mat in a broad back-down pose.

## 4. Impact

Frame 45: B's guard receives the game hit; impact flash and sound marker coincide. Frame 48: B's torso recoils while the prop clears the guard. B's shoulders and back contact the mat before settling; no head-first drop. A recovers with the prop visibly attached.

## 5. The failures that would make it look wrong

1. Prop silhouette obscured: keep blocky head on long shaft readable in the camera view.
2. Prop detaches, clips or changes length: preserve its rigid art anchor.
3. Guard cue and blue's reaction out of sync: put the impact overlay on frame 45, then recoil.
4. Impact pose held too long: one brief visual beat, then clear the prop.
5. Prop motion continues after red recovers or blue snaps to neutral instead of finishing the authored reaction.
