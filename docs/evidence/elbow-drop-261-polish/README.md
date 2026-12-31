# Standing Elbow Drop (#261): diagonal, folded-elbow contact and three distinct outcomes

Native Astra 6.2 author. Continues #711/#765 typed Draft; exact previous main blob `4b0b89147e50ed018bad0e5241b4e0e8d45060a9` retained, including the independently accepted late-step recovery. Final blob `7d2125677498d951bd9a74e1ff934feb2876c859`. **Draft only**, no art, renderer, engine, rules, size overrides or current Ready moves changed. All 54 keys and timings, impact 1.06s, 2.28s finish, sounds, outcomes and contact IDs preserved. Hip and left-palm support span starts moved to brace/sit-up respectively because actual contact happens after elbow-first descent, not while airborne.

## Inspected performance reference

[The Rock's grounded People's Elbow](https://media1.tenor.com/m/CBJHQytckTwAAAAC/the-rock-wwe.gif), visual 65-frame reference inspected through preparation, one-foot launch, folded elbow and side drop (frames 12–32), receiver leg recoil (32–44), separate recovery to standing (44–64). No extra running, pose-showmanship or top-rope entry copied. This is a stylized wrestling performance in a game, not a real striking technique tutorial.

Actual previous main at impact: intended chest approximately x−.04/z0; attacker's right elbow x+.17/+ .23 and z−.26/−.21 in the two castings, visually hidden and too far towards belly/side. Rebuilt diagonal torso and folded-elbow path, final body orientation −40° facing/−60° pitch/20° roll during hit, forearm and fist lifted, upper shoulder above the targeted chest, hip remains beside opponent before mat support. Receiver reacts visibly with raised legs and arms, then settles; the striking arm now withdraws from z−.05/−.04 to z−.42/−.39 immediately after compression. Smooth side-roll/sit-up followed by prior grounded late-step recovery. Miss rolls out in depth and +.65m along the mat so the elbow lands in empty space; blocked raises and crosses both guard forearms before the drop, then visibly uncrosses, without any hit marker or held pose.

## Actual proof

Both full source-quality Kojiro Sakamoto/Tane Whakatau GLBs, original materials, shared game `readMove`, Skeleton, `rosterMeasurements`, `filePlayback` and light. 24fps uniform interpolated continuous videos plus every named key in actual two-angle frame sheets, 71 samples per outcome/casting (426 samples × 2 views). The game angle and opposite side are stacked in each image. No dummy models or cropped poses. Actual browser page errors zero. This is isolated model playback, **not** full legal match or physical phone acceptance. 

| Outcome | Kojiro → Tane | Tane → Kojiro |
|---|---|---|
| Hit | [continuous](primary-hit.mp4) · [all samples](primary-hit-all.jpg) · [impact](primary-hit-impact.jpg) | [continuous](reverse-hit.mp4) · [all samples](reverse-hit-all.jpg) · [impact](reverse-hit-impact.jpg) |
| Miss | [continuous](primary-miss.mp4) · [all samples](primary-miss-all.jpg) | [continuous](reverse-miss.mp4) · [all samples](reverse-miss-all.jpg) |
| Blocked | [continuous](primary-blocked.mp4) · [all samples](primary-blocked-all.jpg) | [continuous](reverse-blocked.mp4) · [all samples](reverse-blocked-all.jpg) |

Strict shared checker PASS, source parsed metadata comparison and file formatting PASS. [Raw actual geometry metric samples](measurements.json), 126 times at 48Hz + all keys per casting/outcome, preserving source geometry, bind and skin weights. Texture references excluded only in CPU measurement. These are nearest sampled surfaces, NOT triangle-intersection or precise signed skin penetration tests:

- Hit 1.06: elbow-region skin to chest top nearest gap 0.16/0.09cm; lowest sampled elbow vertex to chest top 1.67/5.67cm. The closed fist is 21.56/18.12cm away, so contact is elbow rather than fist. Shoulder is 17/19cm above elbow joint, upper torso separate 12.9/4.97cm; actual hip descends after elbow. Some conservative arm/chest proxy overlap and close clothing still present; no claim of zero intersection.
- Miss 1.06: nearest elbow-region to chest gap 55.99/60.32cm; defender visibly rolls away, both finish with the defined A standing/B down states.
- Block 1.06: guard arm gaps 0.05–0.11cm / 0.04–0.05cm, chest gap 8.20/1.13cm. Measured primary guard arm floor residual −1.4cm (previous −6.1cm during raising); reverse arms +2.1/+2.8cm minima.
- All six outcome/casts sampled attacker boot minima ≥0.0cm. Hit attacker torso min +3.1/+3.1cm, supporting palm +2.2/+0.6cm; hit defender torso minimum −1.5/+4.3cm (actual model-shape difference) and arms well above mat. Reverse torso can still appear slightly raised, and close upper-body silhouettes remain compressed from game angle; the raised opposite view makes actual elbow contact easier to see. Miss lands on own hip with elbow tip +10.2/+3.5cm from mat, not a second contact with defender.
- No game import, Ready promotion, merge or deploy from this Draft. Josh visual approval, independent different-model review and actual legal full 390×844 match still required before Ready.
