# High-Angle Dragon Suplex (#446) evidence

Author: muse, model Muse Spark 1.3 (Meta). Draft only, no merge/deploy.
Shared plumbing untouched; only `moves/hyper_dragon.json` and this
evidence folder. Empty Draft authored from behind (turned_away rules, name,
category and Draft status unchanged), differentiated from the German and
Storm Dragon suplexes per the historical sheet in
`docs/moves/hyper_dragon.md`: both arms threaded under the defender's
armpits with hands clasped behind his neck, defender elbows conspicuously
flared with hands beside his head, deep load, defender pelvis raised to a
higher crest (arch hips 1.38 m vs German 1.20 m) on a longer arc
(impact 1.30 s vs German 1.13 s), shoulder-blade impact with hips still
high and legs folded overhead, sustained held bridge (`heldPose: bridge`),
then clasp release, roll clear and recovery to standing while the defender
unfolds down. Hit ends standing/down. Miss: defender ducks under the
reaching arms, the clasp closes on empty air, and he spins out to face the
attacker. Blocked: full nelson locks, defender braces wide, pries the
clasp apart, turns in and shoves the attacker off. Miss/blocked end
standing/standing.

Reference studied before animating: Arisa Nakajima bridging dragon suplex,
https://www.youtube.com/watch?v=-a49lgtrc3k (29.97 fps, downloaded and
frame-inspected). Full nelson lock with defender arms raised about
1.7-2.4 s, dip about 2.7-2.85 s, lift and backward arch about
2.9-3.25 s, shoulder/upper-back impact about 3.30 s, bridge held through
the end of the clip. The authored hit keeps that lock, dip, high arch,
shoulder-first landing and held bridge, with the sheet's higher crest and
longer rising arc.

- `hit-keys.png`: key stills (start, locked, load, arch, tuck, impact,
  bridge, finish) in game, opposite, and reverse-casting angles, inspected
  before the full render.
- `miss-blocked-keys.png`: miss/blocked keys, game and opposite angles.
- Continuous actual-model GIFs (game poser, sourceQualityModels Kojiro
  Sakamoto / Tane Whakatau, 24 fps, full bodies/boots/mat): hit 71 frames,
  miss 26, blocked 37, each in both castings (`-reverse`) plus opposite
  camera (`-opposite`). Continuous hit sequence inspected frame by frame
  in strips; no teleporting, floor penetration or height jumps seen.

Checks: strict `move:check` ok; reference strip ok; focused vitest
moveFile+moveValidation 108 passed; prettier ok. `move:clips` advisory:
120 capsule overlap intervals on the reference rigs (full-nelson grip and
inherited suplex trajectory contact; advisory only, not a mesh test).

Residual: in the game angle the clasp behind the neck is partly occluded
by the defender's raised arms (clearer in opposite/reverse); legal
in-game proof and Josh visual decision still required before Ready.
