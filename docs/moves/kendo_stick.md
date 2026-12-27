## 1. Summary

Kendo stick reads as a long thin striped silhouette, held in two hands.  
Clean diagonal silhouette, quick anticipation, single recoil.  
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
| 1 | 6 | 18 | 35 | 65 | 30 | 5 | 15 | guard | Starting pose; long thin striped silhouette visible |
| 8 | 4 | 22 | 55 | 72 | 66 | 5 | 15 | guard | Transition pose; prop anchor retained |
| 16 | -5 | 26 | 120 | 70 | 105 | 4 | 18 | guard | Clear anticipation silhouette |
| 22 | 5 | 25 | 85 | 80 | 55 | -6 | 23 | guard | Staged guard-contact cue; impact graphic |
| 24 | 4 | 27 | 88 | 85 | 70 | -14 | 33 | recoil | Cartoon recoil; guard clears |
| 34 | 8 | 25 | 48 | 75 | 20 | -24 | 35 | recoil | Blue recoils while red resets |
| 50 | 6 | 18 | 35 | 65 | 30 | -10 | 24 | recoil | Blue recoils while red resets |
| 60 | 6 | 18 | 35 | 65 | 30 | -8 | 20 | recoil | Red recovered; blue staggers backward |
| 72 | 6 | 18 | 35 | 65 | 30 | -90 | 28 | mat-rest | Blue's back settles on game mat |
| 88 | 6 | 18 | 35 | 65 | 30 | -90 | 12 | mat-rest | Red holds recovered pose; blue down |

## 3. Contacts

- Frames 1–88: Both hands hold the prop's art anchors at 1.0; mirror the holding-arm pose, retaining each anchor. No prop detachment. A remains in ordinary standing support throughout, weight shown by the knee pose.
- Frames 1–20: A and B remain separated; B's forearms are in readable cartoon protective guard, with hands around chest level in screen space.
- Frames 22–23: apparent prop/guard contact is a single stylized cue, with an impact overlay. No mesh intersection or other prop/body contact.
- After 23: keep prop clear of B while both finish their reaction. B's back settles on the mat, followed by a quiet down pose.

## 4. Impact

Frame 22: B's guard receives the game hit; impact flash and sound marker coincide. Frame 24: B's torso recoils while the prop clears the guard. B's shoulders and back reach the mat after the stagger; he settles in a broad back-down pose. A recovers with the prop visibly attached.

## 5. The failures that would make it look wrong

1. Prop silhouette obscured: keep long thin striped silhouette readable in the camera view.
2. Prop detaches, clips or changes length: preserve its rigid art anchor.
3. Guard cue and blue's reaction out of sync: put the impact overlay on frame 22, then recoil.
4. Impact pose held too long: one brief visual beat, then clear the prop.
5. Prop motion continues after red recovers or blue snaps to neutral instead of finishing the authored reaction.
