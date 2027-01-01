# European uppercut v1: builder check

Refs #268. The shared strike builder is unchanged. The two-step walk-in was resampled for 30 fps; the revised follow-through stops lower and the chin-clutch recovery starts earlier. The forearm is the only allowed contact surface.

**Independent Astra visual check: 8.5/10.** The approach, rising forearm, high follow-through, defender recoil and chin-clutch recovery read clearly. The first pass scored 8/10 and prompted a smoother approach and proof of forearm rather than glove contact. Passed to duet for PR review; this is not duet’s approval.

On the evaluated meshes, the forearm is 2.19 cm clear on GIF frame 21. On frame 22 its surface intersects the head; the fist does not intersect and is 1.19 cm clear. By frame 23 the forearm is clear. The validator enforces forearm-only contact, with a 3 cm maximum proxy depth. The art was inspected through consecutive approach and impact frames, not just the 18-frame sheet.

The unchanged gate rendered 45 frames, matched builder and replay to 0.0005 mm, matched all ten move baselines, and passed 28 rule tests. The validator reports zero errors. Two acceleration warnings remain at the strike/reaction: A at GIF 18, 20 and 21 (worst 27 cm/frame²), B at 22 (24 cm/frame²); there are no walk-in pop warnings. No warnings were suppressed.

- [GIF](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/blender/european_uppercut_v1.gif)
- [18-frame sheet](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/blender/european_uppercut_v1_frames.png)
- [Validator report](../../evidence/blender/european_uppercut_v1_validation.json)
