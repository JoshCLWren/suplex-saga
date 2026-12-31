# Elbow Drop — Draft lateral descent
Base 19778f94. Real professional wrestling motion reference: [The Rock's People's Elbow onto grounded opponent](https://media1.tenor.com/m/CBJHQytckTwAAAAC/the-rock-wwe.gif). The standing launch and sideways fall were examined from the actual clip. It contains a run and showmanship not copied into this existing standing move.

Original vs candidate at 1.06s impact, actual source-quality OpenGame models, current game poser. Values in centimetres; skin gap is nearest sampled upper/lower arm to chest vertex, NOT triangle collision or a precise elbow-tip distance. Elbow joint vertical offset relative to pelvis (positive is above) is measured separately.

| Measure | Kojiro attacking before → after | Tane attacking before → after |
|---|---:|---:|
| Sampled arm/chest gap | 6.06 → 1.99 | 0.11 → 0.15 |
| Shoulder joint above pelvis | 37.28 → 11.89 | 35.36 → 9.66 |
| Elbow joint relative to pelvis | +23.10 → −4.13 | +18.78 → −5.72 |
| Attacker's pelvis skin above mat | 3.17 → 8.20 | 3.07 → 7.66 |

At the compression key 40ms later the pelvis is near 2.49 / 2.06 cm above the mat, allowing the falling silhouette to lead before the seated support. Original duration, rules, named impact, contact declarations, miss and blocked outcomes unchanged.

Remaining blocker: existing stand-up sequence has intermediate boot floor penetration (primary left boot −9.9 cm at 1.708s, right −8.0 cm at 1.875s); a planted/raised foot interpolation review is still needed. Arm/chest gap alone cannot certify no body clipping. This remains an editable Draft, not gameplay approval.

71 unique actual-model samples for each role assignment (24fps + named keys). During the candidate hit the lowest attacker torso floor point was +2.21 / +2.05cm, lowest head +39.41 / +34.91cm, and lowest supporting hand −0.69 / −1.68cm. Reverse recovery boot still penetrates up to 13.14cm (left) / 10.86cm (right).

[Primary full hit GIF](primary.gif) / [swapped full hit GIF](reverse.gif) / [paired two-angle keys](frames.jpg). The visual descent is more side-on, not a fully resolved elbow-drop read; at compression the near-side arm and torso still partially obscure the exact elbow. Swapped actors retain a tight body silhouette. No false declaration of a visual pass or Ready. No match, miss/block new visual checks or actual phone UI proof in this iteration.
