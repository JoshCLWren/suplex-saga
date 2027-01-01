# Diving Crossbody (#557) evidence

Author: muse, model Muse Spark 1.3 (Meta). Draft only, no merge/deploy.
Shared plumbing untouched; only `moves/diving_crossbody.json` and this
evidence folder. Empty Draft authored (rules, name, category and Draft
status unchanged): attacker perches and coils on the top turnbuckle,
launches, turns transverse in flight, and drives his torso across the
standing defender's upper chest (impact 1.14 s), taking him back-first
to the mat into a chest cover, then kneels beside him; ends down/down.
Distinct from the Flying Crossbody (#566, running launch at mat height)
and from the Frog Splash / Top Rope Splash (defender already down).
Miss: defender sidesteps, attacker sails past and lands prone on empty
mat (impact `empty_mat`, 1.32 s), recoils and kneels; ends
down/standing. Blocked: defender catches the transverse body on his
forearms (impact `catch`, 1.14 s), stalls the flight, drops the
attacker prone in front of him and steps clear; ends down/standing.

Reference studied before animating: Edge's diving crossbody on Justin
Gabriel, https://www.youtube.com/watch?v=nmeLaP-RuUQ (25 fps,
downloaded and frame-inspected): perch on the top turnbuckle, launch
about 3.6 s, torso transverse across the upper chest at impact about
4.1 s (frame ~102), mat landing and chest cover. Christian's diving
crossbody https://www.youtube.com/watch?v=Thq6uY43JSo also inspected
(impact about 2.3 s, same perch, transverse torso and cover).

- `hit-keys.png`: key stills (perch, coil, launch, flight, extend,
  impact, descend, landing, cover, settle, push-up, kneel, finish) in
  game, opposite, and reverse-casting rows, inspected before the full
  render.
- `miss-blocked-keys.png`: miss/blocked keys, game and opposite rows.
- Continuous actual-model GIFs (game poser, sourceQualityModels Kojiro
  Sakamoto / Tane Whakatau, 24 fps, full bodies/boots/mat): hit 65
  frames, miss 58, blocked 60, each in both castings (`-reverse`) plus
  opposite camera (`-opposite`). Continuous sequences inspected in
  strips; no teleporting, floor penetration or height jumps seen.

Checks: strict `move:check` ok; reference strip ok; focused vitest
moveFile+moveValidation 108 passed; prettier ok. `move:clips` advisory:
116 capsule overlap intervals on the reference rigs (transverse chest
press, forearm catch and cover contact; advisory only, not a mesh
test).

Residual: in the game angle the defender's back partly hides the
attacker's torso at impact (clear in the opposite angle); legal
in-game proof and Josh visual decision still required before Ready.
