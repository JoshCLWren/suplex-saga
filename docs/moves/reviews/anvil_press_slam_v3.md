# Gorilla Press Slam v3 — repair and visual check

Refs #437. Internal move ID: `anvil_press_slam`; display name: Gorilla Press Slam.

## Changes from v2

1. Reworked load and front pickup to keep elbows routed naturally, separate both bodies, and maintain the existing grip contact requirements. Corrected the receiver's drape and the overhead lift so the attacker’s crown and forearms clear the receiver. No new overlap exemptions or shared-source changes.
2. Kept a controlled overhead hold and improved the receiver's performance with changing arm reactions, asymmetric knee bend, release response and landing sell instead of the rigid carry that Josh rejected.
3. Reworked the attacker's recovery so both elbows bend loosely and both hands settle naturally down and away from the hips instead of inward across the body. At frame 64, left/right elbow flexion changed from about 5 degrees to about 27/33 degrees; wrists are approximately 12 cm farther out on their respective sides. Pre-54 generated pose keys and all receiver samples were identical to the prior accepted geometry.
4. Checked all 71 rendered frames in the actual game view and an independent opposite-angle diagnostic (142 images in total), both full bodies and arms. No meaningful crop, clipping, or new visible pose pop. Independent Astra art assessment: 7.8/10, passes the requested artistic check. The press is controlled rather than a dramatic cast, and the attacker remains somewhat stiff in the hold. Josh viewed the revised recovery preview and said it looked better.

The references are [Ultimate Warrior's WWE profile](https://www.wwe.com/superstars/ultimatewarrior) (identifies Gorilla Press Slam as his signature move) and [Bobby Lashley's March 24, 2006 WWE match clip](https://www.wwe.com/videos/bobby-lashley-takes-out-mnm-with-a-gorilla-press-smackdown-march-24-2006). The reference pages were accessed; playback footage was not viewed or recreated. Motion was judged from the original authored sheet and the rendered rig.

## Validation

- Actual Blender 5.3.0, pristine rig copied; no original rig modification.
- Strict validator **PASS**: 71 frames, 0 errors, 3 existing warning categories (minor overlap in f0/f4 and acceleration warnings). Original rule blob remained unchanged. Evaluated mesh diagnostic found no material non-hand intersection over 3.5 cm; one crown-vertex contact at f45 measured approximately 2.46 mm; no mesh intersection in f54–70.
- Updated only this move's baseline after owner feedback, then ran `tools/blender/check_move.sh anvil_press_slam v3`: **GATE PASS**.
- Builder vs. replay: equivalent, worst 0.0000 mm, 71 frames; all 19 pose baselines equivalent; 33 rule unit tests passed.
- Final gate GIF SHA-256 `499036bf82149017432740d25ceb983fb7049e335cf692f43e78bb583a73bb30`, final frame sheet `7b2ed0f9259291f47bc012dfb49119f0a63e709507f202a5e800269b8c1119a8`. Both exactly match the previews the owner and independent artistic reviewer saw.
- Updated this move's position catalog and chain piece ranges; local full TypeScript checkout was unavailable, so hosted `pnpm check` remains the separate CI gate. Never merge without Duet review and green CI.
