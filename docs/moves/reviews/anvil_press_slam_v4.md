# Gorilla Press Slam v4 — lockout, pickup, receiver arms

Refs #437. Internal move ID `anvil_press_slam`; display name Gorilla Press Slam. Owner-approved exact Z2 preview.

## Latest review fixes

- **Gif frames 30–40:** both attacker elbows now have measured 5.1–5.9 degrees of flexion (shoulder-to-elbow and elbow-to-wrist vectors), rather than 32–47 degrees. Both palms retain support of the back/pelvis under the unchanged contact rules. Actual minimum head skin-to-receiver skin distance is 12.77–13.30 cm, confirming that the crown is clear even when the game camera foreshortens the grip.
- **Frames 10–14:** continuous right wrist and elbow trajectory, replacing the alternating fist swings toward the face. Measured wrist-to-head distances f10–15 are 37.9, 23.6, 13.4, 16.3, 26.1, 35.4 cm, respectively. This is one smooth approach and retreat through pickup rather than repeated flailing.
- **Frames 27–43:** receiver arms soften outward and down rather than sticking upward. In the stable f30–40 hold, measured elbows are about 40 degrees and wrists 15–18 cm below the shoulders. Asymmetric knee activity and release reaction are retained.
- **Mesh:** reduced the early deep digit overlaps (previous multi-vertex clusters up to roughly 10.5 cm) with surface-normal exterior corrections and relaxed draped fingers; restored exact drape wrist contact. Multi-vertex hand clusters f4–23 now at most approximately 3.1 cm. A small two-vertex B upper-arm contact at f14 measures 3.74 cm; the single f45 crown vertex remains 2.46 mm. No material non-hand clipping was visible.
- **Release and recovery preserved:** every compiled pose key f44–70 is identical to the prior owner-approved v3. No shared-code, rig, contact-rule or other move changes.

## Verification

- Actual Blender 5.3.0, isolated copy of pristine rig.
- Every full frame inspected from both game and opposite diagnostic angles (71 each, 142 total). No crop; minimum raw margins game L/T/R/B 153/45/49/8; alternate 74/53/71/42.
- Independent Sol visual review 7.4/10: smooth pickup, stable recognizable press, no major clipping/crop, relaxed recovery. The long hold remains a little stiff, and camera foreshortening / dangling hands visually crowd the crown, but measured lockout/clearance pass. Owner approved this exact revised preview for the gate.
- Strict validator PASS, 71 frames, **0 errors, 2 warnings** (A/B acceleration/pop warnings; the former body-penetration warning is gone).
- Rebuilt only own pose baseline and ran `tools/blender/check_move.sh anvil_press_slam v4`: **GATE PASS**. Builder/replay equivalent, worst 0.0000 mm, all 19 baselines equivalent, all 33 rule unit tests pass.
- Gate GIF SHA-256 `962523987139002d88e8e98f42cad933caf3c664a71c4a229a8d19f92d3d1323`; frame sheet `529c116542e3026a0e675381030a081bed54081fb0e08c535b059f82c43ffa9f`. Both byte-identical to the owner-reviewed Z2 files.
- Updated own positions and chain-pieces catalog version to v4. Local full TypeScript checkout was unavailable; hosted `pnpm check` is the separate gate and Duet performs formal code review.

## Real performer references

[Ultimate Warrior's WWE profile](https://www.wwe.com/superstars/ultimatewarrior) lists Gorilla Press Slam as his signature move. [Bobby Lashley, March 24, 2006 WWE clip](https://www.wwe.com/videos/bobby-lashley-takes-out-mnm-with-a-gorilla-press-smackdown-march-24-2006) gives a real match reference. The reference pages were accessed, not the footage playback; this original authored animation was evaluated from its own rendered poses, not a recreation of a protected recording.
