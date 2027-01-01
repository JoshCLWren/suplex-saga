# Moonsault — typed native Draft
Base 19778f94. Original stable ID/rules kept; all three result tracks added. The older `dot/wip-562-moonsault` branch at 31e0e8e contains only historic Blender JSON/rules/sheet, no usable typed game move. The existing [Moonsault authored description](../../moves/moonsault.md) calls for a face-away top pad, single backward rotation and open prone landing. This Draft reuses the tested typed `top_rope_shooting_star_press` pose vocabulary with a reversed yaw (180° throughout) and mirrored limb targets relative to global advancing hips, not a copy of SSP's inward-facing trajectory. Distinct miss rolls away and blocked knees brace remain from the family pattern, adapted to the same new path. Attacker ends down as in the typed SSP; the older sheet called for a later standing recovery, which is still a possible refinement, not claimed here.

Reference inspected: [Iyo Sky's Over the Moonsault](https://media1.tenor.com/m/gzHAuFkNNtQAAAAC/iyo-sky-wwe.gif), whole 5.4s clip, facing away on the corner and backward rotating to a grounded chest press.

## Measurements and limitations
Actual source-quality Kojiro Sakamoto and Tane Whakatau GLBs, current game poser. Two roles, 76 unique hit and blocked samples each, 80 miss each (all named keys + 24Hz). Rotation progresses negative pitch from release −10° through −143° inverted and −270° chest down, yaw 180°; hip path moves from corner −1.5m through release into ring, no authored angle wrap. Mat proxy is not the production ring; red turnbuckle pad proxy is centered at corner −1.5m, surface 1.30m, per source. All five named perch keys measured sole heights 130.01–130.10cm in both roles. A transient threshold/surface switch at 0.625s reaches about 127.7cm during release, rather than a perfectly continuous pad departure.

| Hit data | Kojiro attacking | Tane attacking |
|---|---:|---:|
| Lowest attacker hand / boot (cm above mat) | +9.23 / +3.50 | +3.10 / +0.37 |
| Lowest receiver torso / boot (cm above mat) | +0.56 / +2.48 | +6.19 / +3.20 |
| Actual chest-region closest sampled vertex gap at 1.59671s impact | 0.91cm | 0.09cm |
| Maximum estimated vertical torso overlap at cue after support-height fit | 0.06cm | 2.56cm |

The initial close-contact candidate had an estimated 13.9/16.15cm depth in shared x/z chest columns despite close nearest vertices. Raised the landing support; the final 95th-percentile shared-column difference is separation, not overlap, in both castings. Columns use 3.5cm x/z bins; the estimate is conservative approximate sampled geometry, not a full mesh intersection test. The reversed receiver torso can remain above the floor, the primary attacker's support palms hover, and limb crossing/clipping in the cover is not certified absent. Residual miss left boot floor −1.38cm (primary) during receiver roll, otherwise sampled head/torso floors positive. The blocked guard retains raised knees and diver checks/rebounds; no actual match-play claim. Strict checker passed. No Ready promotion.

[Complete hit GIF — primary cast](hit-primary.gif) / [swapped cast](hit-reverse.gif) / [paired hit frame sheet](hit-frames.jpg) / [distinct miss and blocked views](other-outcomes.jpg). All hit keyframes and 24fps samples shown in timed GIFs; both full bodies remain in view, with actual GLB materials. Alternate tracks sampled at named key moments. No production ring/phone match UI proof.

Blocked-contact follow-up: knee proximity was actually 28–31cm from the diver's torso, so converted the visual guard to a two-open-hand chest brace while knees remain bent, rather than claiming a knee hit. At the 1.56536s blocked cue, nearest actual sampled defender hand/diver torso gaps are 0.37 / 0.31cm primary and 4.37 / 4.96cm swapped. Swapped cast therefore remains a visibly incomplete guard (hands can miss/are obscured); the alternate outcome should be polished before Ready. Outcome frame sheet above shows the final guard.
