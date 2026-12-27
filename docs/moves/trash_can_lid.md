## 1. Summary

Trash can lid reads as a circular disc with ribs and center handle, held in one hand.  
Shield-like silhouette and quick wobble-style recoil; distinct from full cylinder.  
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
| 1 | 5 | 18 | 32 | 85 | 20 | 5 | 15 | guard | Starting pose; circular disc with ribs and center handle visible |
| 8 | 2 | 22 | 50 | 92 | 50 | 5 | 15 | guard | Transition pose; prop anchor retained |
| 16 | -4 | 24 | 95 | 88 | 80 | 3 | 18 | guard | Clear anticipation silhouette |
| 23 | 5 | 25 | 75 | 95 | 15 | -6 | 27 | guard | Staged guard-contact cue; impact graphic |
| 25 | 4 | 28 | 78 | 100 | 32 | -16 | 34 | recoil | Cartoon recoil; guard clears |
| 35 | 7 | 24 | 42 | 90 | 20 | -24 | 39 | recoil | Blue recoils while red resets |
| 48 | 5 | 18 | 32 | 85 | 20 | -10 | 22 | recoil | Red recovered; blue staggers backward |
| 60 | 5 | 18 | 32 | 85 | 20 | -90 | 28 | mat-rest | Blue's back settles on game mat |
| 76 | 5 | 18 | 32 | 85 | 20 | -90 | 12 | mat-rest | Red holds recovered pose; blue down |

## 3. Contacts

- Frames 1–76: One visible hand holds the prop art anchor at 1.0; the free hand remains in loose guard. No prop detachment. A remains in ordinary standing support throughout, weight shown by the knee pose.
- Frames 1–21: A and B remain separated; B's forearms are in readable cartoon protective guard, with hands around chest level in screen space.
- Frames 23–24: apparent prop/guard contact is a single stylized cue, with an impact overlay. No mesh intersection or other prop/body contact.
- After 24: keep prop clear of B while both finish their reaction. B's back settles on the mat, followed by a quiet down pose.

## 4. Impact

Frame 23: B's guard receives the game hit; impact flash and sound marker coincide. Frame 25: B's torso recoils while the prop clears the guard. B's shoulders and back reach the mat after the stagger; he settles in a broad back-down pose. A recovers with the prop visibly attached.

## 5. The failures that would make it look wrong

1. Prop silhouette obscured: keep circular disc with ribs and center handle readable in the camera view.
2. Prop detaches, clips or changes length: preserve its rigid art anchor.
3. Guard cue and blue's reaction out of sync: put the impact overlay on frame 23, then recoil.
4. Impact pose held too long: one brief visual beat, then clear the prop.
5. Prop motion continues after red recovers or blue snaps to neutral instead of finishing the authored reaction.
