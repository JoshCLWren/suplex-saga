# Keystone Ankle Lock (#454) — grip/grounding polish, Draft only
Native GPT-6.2 Sol author. Exact formatted source blob `c0db611467949bfb3bc4068588190a9255bf72b6` (source checkpoint `406a04e83d0c24d4708950c63b7df52bb2918a06`); parsed-identical to the rendered file. Prior main Draft `287205b088e054b26010eaa8b1d9b942c64e658e` retained in history. Continues #742 and #761. No engine, game rules, original hit duration/impact/held time, misses, blocks, Ready status or model/asset changes.

## Reference and animation changes
Actually inspected all 33 frames of the [Kurt Angle / Rock staged wrestling performance](https://media1.tenor.com/m/4D5RmqnTu2oAAAAC/kurt-angle-ankle-lock.gif), 3.30s of sustained kneeling hold, grounded receiver and visible reaction. The clip does not show the complete earlier entry/turnover, which is retained from the stable game Draft. This is a fictional game performance, not a real-world technique tutorial. Clear two-hand catch, leg lift, turning over, one supported kneeling hold, receiver reaction, opening/release and retreat to the free side. Prior entry and exit made boots pass below the mat, and first catch's assisting hand was far from the boot. Two intermediate foot-support keys improve visible approach; both hands now meet at catch. Rear knee and free boot maintain better support in the hold, and the lifter retreats laterally clear of the grounded receiver's legs. Retain named impact `draw` 1.20s and held `hold` 1.86s. Change `heldLoopFrom` from ease (1.60s) to react (1.39s) strictly after impact: sustained strain/ease/hold only, never entry or release. Miss and blocked original parsed outcomes are byte-equivalent structurally, distinct failed attempts without held pose, both end standing/down.

## Actual model evidence
Full-quality Kojiro Sakamoto/Tane Whakatau GLBs (original materials, no dummy rigs), current shared readMove, Skeleton, rosterMeasurements and filePlayback. 390×844 side + opposite/front three-quarter views per sample. 84 hit, 31 miss and 31 blocked samples per casting (292 total), all named keys plus 24Hz interpolation, no browser page errors. Uniform 24fps MP4s; hit continuous GIFs separately sent to Josh. Images cover the whole animation timeline (not only highlights).

| Outcome | Kojiro → Tane | Tane → Kojiro |
|---|---|---|
| Hit | [continuous](primary-hit.mp4), [0](primary-hit-all-0.jpg), [1](primary-hit-all-1.jpg), [2](primary-hit-all-2.jpg) | [continuous](reverse-hit.mp4), [0](reverse-hit-all-0.jpg), [1](reverse-hit-all-1.jpg), [2](reverse-hit-all-2.jpg) |
| Miss | [continuous](primary-miss.mp4), [all samples](primary-miss-all-0.jpg) | [continuous](reverse-miss.mp4), [all samples](reverse-miss-all-0.jpg) |
| Blocked | [continuous](primary-blocked.mp4), [all samples](primary-blocked-all-0.jpg) | [continuous](reverse-blocked.mp4), [all samples](reverse-blocked-all-0.jpg) |

Strict shared move checker and Prettier PASS. Actual skinned geometry diagnostic scanned 84 final hit-time moments per casting with preserved source geometry, bind and weights; textures omitted only for CPU measurement. Nearest hand-skin to boot sampled distances (cm, smaller is closer); floor signed negative is beneath mat.

| Metric | Kojiro before → after | Tane before → after |
|---|---:|---:|
| Catch assisting hand gap | 22.89 → 0.19 | 18.50 → 0.10 |
| Catch other hand gap | 4.05 → 1.07 | 1.91 → 0.11 |
| Held rear shin | +5.0 → +1.2 | +0.7 → −1.1 |
| Held free boot | −0.2 → −1.5 | +3.0 → +1.6 |
| Lowest attacker left boot, whole hit | −5.5 → −0.1 | −7.8 → −2.1 |
| Lowest attacker right boot, whole hit | −12.0 → +0.1 | −14.9 → −1.5 |
| Held supporting hand to boot | 0.15 → 0.15 | 0.14 → 0.14 |
| Held other hand to boot | 0.79 → 0.79 | 0.42 → 0.42 |

[Raw before/after floor/hand distances and advisory capsule proxies](measurements.json). Final rear shin minimum −0.8 cm primary and −3.1 reverse at release; reverse receiver chest supporting arm may hover, and reverse boot near mat. Closely placed limb/torso capsule warnings remain during the inherited turnover, some >20cm proxy depths; not proven skin penetration and no perfect collision claim. Actual previews depict clear locked cradle and distinct outcomes, but reviewer/Josh should inspect both casts, particularly close knee/leg alignment and earlier miss/block. Matching the older stable Draft outcomes does not constitute gameplay or full ring/camera proof; no actual legal phone match, physical handset, promotion, merge or deployment. Review by a different model, owner visual approval, legal held/wrench/release play and full phone match required before Ready.
