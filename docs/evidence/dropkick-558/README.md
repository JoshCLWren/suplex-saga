# Dropkick: grounded approach, landing and distinct outcomes (#558)

Reference footage independently inspected frame by frame:
- [Lance Storm dropkick](https://media1.tenor.com/m/jO1y1YOTIccAAAAC/the-most-breathtaking-dropkick-lance-storm.gif), 28 frames: arm counter-swing and compress (5–9), both feet leave mat and knees tuck (10–12), nearly horizontal body and both boots drive upper torso (13–15), legs withdraw and wrestler falls (16–22). Reference falls/rolls after landing; the move file follows the existing standing attacker recovery rule rather than changing gameplay.
- [Randy Orton surprise dropkick](https://media1.tenor.com/m/-EVwhi0H968AAAAC/randy-orton-surprise-dropkick.gif), 51 frames: secondary athletic silhouette reference, not matching the setup (he intercepts the opponent coming off the corner). Frames 22–27 show long body line, two extended boots, torso response and arms kept clear; 28–34 show the fall.

The useful bilateral extension from #764 was already in current main (base move blob bceb690d); preserve the exact hit's jump chamber/extension/impact and both chest press contacts. Correct approach ankle heights as airborne targets are ankle positions not mat-sole targets, restore toe push floor placement and preserve support foot position; fix body/forearm and knee bend direction through landing and seat/rise, and adjust defender's falling boots. Miss uses the same sidestep plus a backward component through two actual planted/unplanted steps, so the miss is visible in the game camera as well as opposite side; boots clear during the off-mat steps; blocked guard intercepts the kick rather than boots continuing into the defender's chest. No changes to timing, 23 keys per outcome, category/rules, impact/contacts, ending stances, size overrides or Draft status.

## Exact source and actual mesh metrics

Exact final move blob 4c3fb4e7aae4d76fd8d2b206d087a904b890a20d (after final diagonal-miss visual correction; earlier checkpoint e61ca490c hit/block tracks unchanged). [Full dense before/after numeric receipt](measurements.json), 71 samples per outcome and casting (each named key plus at most 1/24s chronological samples) using actual current game poser and both full OpenGame source meshes/skin weights, with materials removed only in the CPU diagnostic loader. The render below uses unmodified full model materials. Floor values are cm of nearest sampled actual vertex for boot/shin/hand/forearm/head/trunk/chest; a negative value means below mat. Point distances are unsigned nearest sampled skin vertex separation, not intersection-volume certificates or rigid-body physics.

Worst measured depth across all six tracks corrected from 11.3cm to 1.6cm. Hit at .7667s: actual left/right boot-chest separation .2/.2cm (Kojiro→Tane) and .1/.2cm (Tane→Kojiro). Boot-head clearances 3.3/7.1cm and 7.5/9.8cm. Miss nearest chest at same cue 52.8/49.9cm (previous lateral-only move could appear to touch in the game projection; final diagonal retreat visibly opens a gap). Block cue both boot/guard samples .1–.3cm, chest now 10.4/12.3cm and 5.7/7.8cm; at follow .8s chest stays 8.7/10.8cm and 4.1/6.7cm. No new mechanics, source geometry or model scaling changes.


## Actual final visual evidence

Every named key and every interpolated sample (71 frames × six outcome/casting combos; 426 total) rendered through the game's actual poser with original full-quality Kojiro and Tane geometry/materials. Two camera views of each whole body: actual match-angle azimuth and an opposite, slightly elevated side view. The render is a move-only preview, not a full ring or real gameplay turn. Zero page errors. Viewed all six sheets and exact cue frames; both boots visibly strike on hit, defender visibly evades diagonally on miss, forearm/hands catch and repel the boots on block. The attacker lands, rocks through seated/squat, and stands in every result; hit defender remains down while miss and block stay standing. Videos sample continuous interpolated motion at 24 fps, not named-key slideshows. All source/evidence files exclude third-party reference footage; the reference links above are the original footage.

| Outcome | Kojiro attacks | Tane attacks |
| --- | --- | --- |
| Hit | [Video](primary-hit.mp4) · [all frames](render-primary-hit-all.jpg) · [impact](render-primary-hit-impact.jpg) | [Video](reverse-hit.mp4) · [all frames](render-reverse-hit-all.jpg) · [impact](render-reverse-hit-impact.jpg) |
| Miss | [Video](primary-miss.mp4) · [all frames](clear-primary-miss-all.jpg) | [Video](reverse-miss.mp4) · [all frames](clear-reverse-miss-all.jpg) |
| Blocked | [Video](primary-blocked.mp4) · [all frames](render-primary-blocked-all.jpg) · [cue](render-primary-blocked-impact.jpg) | [Video](reverse-blocked.mp4) · [all frames](render-reverse-blocked-all.jpg) · [cue](render-reverse-blocked-impact.jpg) |

Strict move checker passed. Still an editable Draft; the exact trajectories and rules are unchanged by any eventual separate status-only promotion. Actual game legality and phone match follow separately. No runtime changes, other move edits, merge, or deployment.

Model: gpt-6.2-astra
