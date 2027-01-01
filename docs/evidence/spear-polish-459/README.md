# Spear #459 — body-first Draft

This is an editable draft, not a promotion. Original move ID, rules, category, hit impact at 0.500 s, and outcome endings remain unchanged. Hit ends standing/down at 1.70 s; miss and block stand/stand at 1.25 and 1.10 s. The game-ready catalogue is unchanged.

## Reference footage actually inspected

- [Goldberg vs Dolph Ziggler](https://media1.tenor.com/m/r_HjtnG3VnAAAAAC/goldberg-spear.gif): around source frame 13, shoulder drives into the opponent before the hands support; 15–21, defender tips and lands on his upper back.
- [Goldberg vs Mark Henry](https://media1.tenor.com/m/aHp-AJwoCQQAAAAC/goldberg-spear.gif): around frames 22–33, whole-body tackle sends the defender's legs up and attacker rises.
- [Edge vs King Booker](https://media1.tenor.com/m/O2XYQm3sfAkAAAAC/edge-spear.gif): frames 8–15, shoulder/waist collision, turnover and landing.

Reference clips are linked, not copied into this repository.

## Actual model evidence

Rendered with the game's Skeleton, roster measurements and filePlayback using the unmodified full-quality Kojiro Sakamoto and Tane Whakatau models. Two views of the entire bodies in each 390×844 frame (side and opposite three-quarter). Render captures the interpolated playback at 24 fps plus every named key, not just keyframe snapshots:

- [Kojiro attacking (57 samples)](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/spear-polish-459/Spear-primary.mp4)
- [Tane attacking (57 samples)](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/spear-polish-459/Spear-reverse.mp4)
- [Block, Kojiro attacking (36 samples)](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/spear-polish-459/Spear-blocked.mp4)
- [Miss, Kojiro attacking (41 samples)](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/spear-polish-459/Spear-miss.mp4)

All four streams finished, with no page errors. Videos use the same frames as the continuous GIFs delivered for owner review. The 0.500 s [impact in both casts](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/spear-polish-459/impact.jpg) illustrates shoulder-led waist contact, not a punch. Final unsigned nearest sampled skinned-surface separation, centimetres:

| Cast | Time | Lead shoulder to defender torso | Lead hand | Head |
|---|---:|---:|---:|---:|
| Kojiro attacks | 0.480 | 3.889 | 11.763 | 13.403 |
| Kojiro attacks | 0.500 | 0.694 | 15.677 | 10.190 |
| Tane attacks | 0.480 | 2.418 | 8.560 | 10.587 |
| Tane attacks | 0.500 | 0.084 | 11.231 | 7.959 |

These are sampled, unsigned proximity measurements, not proof of exact triangle intersection. The other hand is >75 cm from the torso at impact. Attacker dips into shoulder contact, the defender folds and flips, one open support hand follows briefly without a through-body grip, legs clear the torso, upper back lands and attacker posts and stands. Block is a standing brace and recovery; miss has no impact. No new runtime logic.

Intermediate dense actual-model capsule and skin-floor scans checked all interpolated samples while developing the animation. The immediately previous revision (identical apart from the final 0.500 s lead-hand target adjustment) reduced severe hit proxy overlap counts (>=10 cm) from 163/168 to 0/3 in the two castings and head proxy counts (>=5 cm) from 15/4 to 0/0. Reverse cast still had a few intended contact-envelope overlaps (max 11.7 cm), reverse blocked arm-envelope overlap (around 12.7 cm), and small skin-floor excursions whose depth depends on the model (down to around 3–4 cm). These are not clearance-perfect; a strict schema, game poser, and frame review do not imply a finished match-ready animation. Final impact measurements above and all videos are from the final JSON, not the intermediate revision.

## Verification/limits

- Strict existing checker: `move:check moves/spear.json` passed.
- Actual full-body preview streams reviewed through attack, fall and recovery and each primary alternative; 191 captures total.
- Not a full game match, not a physical phone, not verified for every roster build.
- Owner visual acceptance and a different-model review required before any Ready promotion.

Model: GPT-6.2 Sol (native Dot worker).
