# Kneeling Side Slam (#476) evidence

Author: muse, model Muse Spark 1.3 (Meta). Draft only, no merge/deploy.
Shared plumbing untouched; only `moves/kneeling_side_slam.json` and this
evidence folder. Hit-only Draft completed (rules, name, category and Draft
status unchanged): existing scoop lift preserved, defender carried
horizontal across the attacker's chest, attacker drops to his knees and
drives the defender back-first to the mat beside him (impact 1.233 s),
then stands; ends standing/down. Distinct from the Ready Sidewalk Slam
(seated/leg-drop landing, defender on the other side) and from Body Slam
(defender thrown in front). Miss: defender sidesteps the scoop, attacker
drops to an empty kneel and recovers. Blocked: defender sprawls on the
scoop with hands on the attacker's shoulders, drives him to his knees,
then shoves clear (impact `shove`, 0.95 s). Miss/blocked end
standing/standing.

Reference studied before animating: Big Boss Man's kneeling sidewalk
slam (Boss Man Slam), https://www.youtube.com/watch?v=XpqOucwVF-0
(29.97 fps, downloaded and frame-inspected): horizontal carry about
14.0 s, attacker falls to his knees beside the defender with back-first
impact about 14.57 s (frame ~437), then kneeling settle. Kevin Nash
sidewalk slam https://www.youtube.com/watch?v=AoHyD_cUVK8 also inspected
for the scoop/carry; Nash lands seated, Boss Man kneels, and the
authored hit keeps the kneeling landing.

- `hit-keys.png`: key stills (start, scoop, lift, inverted, horizontal,
  drop, impact, settle, finish) in game, opposite, and reverse-casting
  rows, inspected before the full render.
- `miss-blocked-keys.png`: miss/blocked keys, game and opposite rows.
- Continuous actual-model GIFs (game poser, sourceQualityModels Kojiro
  Sakamoto / Tane Whakatau, 24 fps, full bodies/boots/mat): hit 49
  frames, miss 45, blocked 40, each in both castings (`-reverse`) plus
  opposite camera (`-opposite`). Continuous sequences inspected in
  strips; no teleporting, floor penetration or height jumps seen.

Checks: strict `move:check` ok; reference strip ok; focused vitest
moveFile+moveValidation 108 passed; prettier ok. `move:clips` advisory:
60 capsule overlap intervals on the reference rigs (scoop grips, carry
support and sprawl contact; advisory only, not a mesh test).

Residual: the preserved hit lift passes through a brief inverted carry
before the horizontal side-slam position; legal in-game proof and Josh
visual decision still required before Ready.
