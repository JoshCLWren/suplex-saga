## 1. Summary

Reinforced chair reads as a wide rectangular frame with reinforcement bars, held in two hands.  
Slow, heavy-looking lift and pronounced recoil; base the staging on folding_chair.  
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
| 1 | 8 | 18 | 28 | 40 | -45 | 5 | 15 | guard | Starting pose; wide rectangular frame with reinforcement bars visible |
| 12 | 3 | 26 | 65 | 62 | 20 | 5 | 15 | guard | Transition pose; prop anchor retained |
| 26 | -10 | 35 | 145 | 60 | 112 | 2 | 20 | guard | Clear anticipation silhouette |
| 34 | -5 | 30 | 135 | 62 | 95 | 0 | 25 | guard | Transition pose; prop anchor retained |
| 40 | 8 | 28 | 78 | 76 | 18 | -6 | 30 | guard | Staged guard-contact cue; impact graphic |
| 42 | 6 | 31 | 78 | 80 | 28 | -18 | 40 | recoil | Cartoon recoil; guard clears |
| 52 | 6 | 25 | 45 | 76 | -18 | -38 | 52 | falling | Blue recoils while red resets |
| 66 | 4 | 18 | 30 | 52 | -40 | -90 | 35 | mat-rest | Blue settles on the mat |
| 86 | 6 | 16 | 28 | 40 | -45 | -90 | 10 | mat-rest | Red recovered, blue down |

## 3. Contacts

- Frames 1–86: Both hands hold the prop's art anchors at 1.0; mirror the holding-arm pose, retaining each anchor. No prop detachment. A remains in ordinary standing support throughout, weight shown by the knee pose.
- Frames 1–38: A and B remain separated; B's forearms are in readable cartoon protective guard, with hands around chest level in screen space.
- Frames 40–41: apparent prop/guard contact is a single stylized cue, with an impact overlay. No mesh intersection or other prop/body contact.
- After 41: keep prop clear of B while both finish their reaction. B settles on the game mat in a broad back-down pose.

## 4. Impact

Frame 40: B's guard receives the game hit; impact flash and sound marker coincide. Frame 42: B's torso recoils while the prop clears the guard. B's shoulders and back contact the mat before settling; no head-first drop. A recovers with the prop visibly attached.

## 5. The failures that would make it look wrong

1. Prop silhouette obscured: keep wide rectangular frame with reinforcement bars readable in the camera view.
2. Prop detaches, clips or changes length: preserve its rigid art anchor.
3. Guard cue and blue's reaction out of sync: put the impact overlay on frame 40, then recoil.
4. Impact pose held too long: one brief visual beat, then clear the prop.
5. Prop motion continues after red recovers or blue snaps to neutral instead of finishing the authored reaction.
