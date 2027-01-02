# Backdrop Driver (#445) evidence

Author: muse, model Muse Spark 1.3 (Meta). Draft only, no merge/deploy.
Shared plumbing untouched; only `moves/backdrop_driver.json` and this
evidence folder. Empty Draft authored from behind (turned_away rules, name,
category and Draft status unchanged), differentiated from the German suplex
per the historical sheet in `docs/moves/backdrop_driver.md`: attacker offset
to the near side with his head beside the defender's near ribs, far hand on
the waistband and near hand scooping under the near thigh (not a two-handed
waistlock), defender's near arm draped over the attacker's shoulder, deep
dip and high lift, steep inverted fall with the defender's hips still high
at the named impact on his upper back, attacker falls beside him and
releases with no held bridge, defender folds then unrolls while the attacker
rolls up to standing. Hit ends standing/down. Miss: defender ducks forward
out of the reaching grip, the waist/thigh grip closes on empty air, and he
spins out to face the attacker. Blocked: grip locks, defender braces wide,
pries the grip apart, turns in and shoves the attacker off. Miss/blocked
end standing/standing.

Reference studied before animating: Steve Williams' Dangerous Backdrop
Driver on Kenta Kobashi, https://www.youtube.com/watch?v=p66LyZbFjAE
(30 fps, downloaded and frame-inspected). First driver: waistlock behind
about 7.8-8.2 s, dip and lift about 8.2-8.5 s, defender inverted with legs
high about 8.6-8.7 s, upper-back/shoulder impact about 8.8 s, attacker
falls beside without holding a bridge and the defender folds flat. The
authored hit keeps that waist grip, high lift, steep landing and beside
fall, with the sheet's waist-and-thigh grip and lateral offset.

- `hit-keys.png`: key stills (start, locked, load, arch, tuck, impact,
  beside, finish) in game, opposite, and reverse-casting angles, inspected
  before the full render.
- `miss-blocked-keys.png`: miss/blocked keys, game and opposite angles.
- Continuous actual-model GIFs (game poser, sourceQualityModels Kojiro
  Sakamoto / Tane Whakatau, 24 fps, full bodies/boots/mat): hit 63 frames,
  miss 26, blocked 37, each in both castings (`-reverse`) plus opposite
  camera (`-opposite`).

Checks: strict `move:check` ok; reference strip ok; focused vitest
moveFile+moveValidation 108 passed; prettier ok. `move:clips` advisory:
130 capsule overlap intervals on the reference rigs (grip/drape contact and
the inherited suplex trajectory; the German sibling reports 90; advisory
only, not a mesh test). The actual-model physical checker could not run in
this shell because the shared `node_modules` lacks `three-mesh-bvh`.

Residual: the thigh scoop reads at the defender's hip/shorts line in the
game angle (clearer in opposite/reverse); legal in-game proof and Josh
visual decision still required before Ready.
