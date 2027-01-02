# Running Dropkick (#560) evidence

Author: muse, model Muse Spark 1.3 (Meta). Draft only, no merge/deploy.
Shared plumbing untouched; only `moves/running_dropkick.json` and this
evidence folder. Empty Draft authored (rules, name, category and Draft
status unchanged), built from the Ready Dropkick base lengthened with a
running approach as `docs/moves/running_dropkick.md` directs: two clear
running strides with alternating arm swing and planted feet, gather,
takeoff, tuck, paired boots extended together into the standing
defender's chest (impact 1.18 s), both men fall back, attacker rocks
through sitting to a standing guard, defender stays down; ends
standing/down. Distinct from the standing Dropkick (short approach,
lower boots) and the Missile Dropkick (top-rope launch). Miss: defender
sidesteps and steps back clear, paired boots fall short into empty air
in front of him (`empty_air`, 1.18 s), attacker lands on his back and
recovers to guard; ends standing/standing. Blocked: defender catches
both boots on his forearms (`catch`, 1.18 s), shoves them away, attacker
drops short onto his back and recovers; ends standing/standing.

Reference studied before animating: Finn Balor's running (shotgun)
dropkick in "17 running dropkicks that will drill you in the face: WWE
Fury", https://www.youtube.com/watch?v=Lpuec-5dSfk (30 fps, downloaded
and frame-inspected): run-in from about 1.0 s, launch about 3.8 s,
paired boots to the chest at impact about 4.0 s (frame ~120), defender
driven back and down, attacker lands on his back and sits up. Jack
Gallagher's running corner dropkick
https://www.youtube.com/watch?v=Ju8Xl1cuzJU also inspected (impact about
3.5 s, same sprint, horizontal paired boots and back landing).

- `hit-keys.png`: key stills (run start, strides, gather, takeoff, tuck,
  extend, impact, descend, back landing, seat, finish) in game,
  opposite, and reverse-casting rows, inspected before the full render.
  Boots meet the chest in both angles and both castings; full bodies,
  boots and mat in frame.
- `miss-blocked-keys.png`: miss/blocked keys, game and opposite rows.
  Miss boots fall clear in front of the retreating defender; blocked boots stop
  on the defender's forearms.
- Continuous actual-model GIFs (game poser, sourceQualityModels Kojiro
  Sakamoto / Tane Whakatau, 24 fps, 60 frames each, full bodies/boots/
  mat): hit, miss, blocked, each in both castings (`-reverse`) plus
  opposite camera (`-opposite`). Continuous sequences inspected in
  strips; no teleporting, floor penetration or height jumps seen.

Checks: strict `move:check` ok; focused vitest moveFile+moveValidation
108 passed; prettier ok. `move:clips` advisory: 34 capsule overlap
intervals on the reference rigs (boot/chest and forearm-catch contact
plus inherited seat/rise self-contact; advisory only, not a mesh test).

Residual: the gather-to-takeoff beat reads upright for a moment before
the tuck; legal in-game proof and Josh visual decision still required
before Ready.
