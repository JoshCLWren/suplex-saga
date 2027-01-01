# Leg Drop v1 — visual review and evidence

Refs #449.

The first published version uses the exact v10 authored animation after 10 internal iterations. Gate renders are byte-identical to the previously assessed GIF (SHA256 `8059e3c328c476c894956a4f0e0e5f1aa19326721cc394ecad133abc4719e71f`).

Independent peer visual assessment: **7.8/10**. Both full 69-frame camera sequences were examined. Upright recovery at frames 65–68 is stable, the receiver's wrist/hand at frame 34 looks natural, recoil is staggered, and there is no material visible clipping or cropping. The peer's exact model ID is not recoverable; this is not a formal Duet approval.

Builder evidence: 0 signed mesh inside vertices across both wrestlers in all 69 frames. Strict validator passed with 0 errors and two warning categories: proxy overlap at frames 33–34 and motion-pop diagnostics. These warnings remain disclosed; no rule or overlap allowance was loosened. The shared builder remains unchanged.

Reference stills consulted during construction (no footage copied):
- https://www.wwe.com/classics/thanksgiving-night-wrestling-photos
- https://www.foxsports.com/watch/1773711939559
- https://www.timesunion.com/sports/article/wwe-albany-steve-austin-ric-flair-hulk-hogan-21146025.php

Primary GIF: [leg_drop_v1.gif](../../evidence/blender/leg_drop_v1.gif).
Frame sheet: [leg_drop_v1_frames.png](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/blender/leg_drop_v1_frames.png).

Model: gpt-6.2-astra
