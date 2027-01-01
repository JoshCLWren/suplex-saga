# High-Angle Boston Crab (#452) evidence

Author: muse, model Muse Spark 1.3 (Meta). Draft only, no merge/deploy.
Shared plumbing untouched; only `moves/iron_vise_crab.json` and this
evidence folder. Empty Draft authored (rules, name, category and Draft
status unchanged), differentiated from the Ready Boston Crab
(`ironjaw_boston_crab`) per the historical sheet in
`docs/moves/iron_vise_crab.md`: attacker steps farther back, seats deep
on the defender's lower back (attacker hips 0.43 m at maximum vs 0.52 m
in the Ready crab), leans back in two stages (chest bend -8 seat lock,
-14 first pull, -18 maximum vise), defender pelvis raised higher
(0.34 m vs 0.21 m) with chest/head grounded and shins folded tighter
under the attacker's arms (boots 0.90 m). Hit: collect both ankles,
lift, step-over turnover, seat lock impact at 1.93 s, first pull
(`heldLoopFrom`) to held maximum vise (`heldPose`), separate release,
step clear; ends standing/down. No tap or surrender gesture in the
held/wrench loop. Miss: defender rolls away prone before the ankles are
secured. Blocked: defender braces with knees up into the attacker's
grip, attacker withdraws. Miss/blocked end standing/down.

Reference studied before animating: Chris Jericho locks in the Walls of
Jericho (elevated Boston crab) against Dean Ambrose is the top-rope
variant, so the entry reference used was Jericho's Walls of Jericho
finisher clip https://www.youtube.com/watch?v=uRKDPzm5vtA (25 fps,
downloaded and frame-inspected): legs collected about 2.5-3.0 s,
step-over turnover about 3.5-3.9 s, seat/knee lock impact about
4.1 s (frame ~102), defender chest and head grounded with pelvis
lifted high and back arched, sustained lean-back pressure, then
release. The authored hit keeps that collect, turnover, deep seat,
grounded chest, raised pelvis and two-stage lean-back.

- `hit-keys.png`: key stills (start, collect, lift, turn, turned, seat
  lock, first pull, held, finish) in game, opposite, and
  reverse-casting rows, inspected before the full render.
- `miss-blocked-keys.png`: miss/blocked keys, game and opposite rows.
- Continuous actual-model GIFs (game poser, sourceQualityModels Kojiro
  Sakamoto / Tane Whakatau, 24 fps, full bodies/boots/mat): hit 86
  frames, miss 23, blocked 27, each in both castings (`-reverse`) plus
  opposite camera (`-opposite`). Continuous hit sequence inspected in
  strips; no teleporting, floor penetration or height jumps seen.

Checks: strict `move:check` ok; reference strip ok; focused vitest
moveFile+moveValidation 108 passed; prettier ok. `move:clips` advisory:
128 capsule overlap intervals on the reference rigs (ankle grips, seat
contact and turnover contact; advisory only, not a mesh test).

Residual: in the game angle the defender's forearms prop his chest
slightly during the maximum vise (clearer grounded in opposite/reverse);
legal in-game proof and Josh visual decision still required before Ready.
