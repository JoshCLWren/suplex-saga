# Gutwrench Throw (#441) evidence

Author: muse, model Muse Spark 1.3 (Meta). Draft only, no merge/deploy.

Reference studied before animating: Cesaro delayed gutwrench suplex,
https://www.youtube.com/watch?v=L4vgpZRlyBI — side waistlock, defender held
crosswise horizontal, barrel roll chest-down to back-down, upper-back impact
about 2.33 s in the replay angle (about 1.0 s first angle). Repo sheet
`docs/moves/gutwrench_throw.md` constraints retained: release overhead,
attacker recovers through one knee to guard, visible mat between them.

- `hit-keys.png`: key stills (start, alongside, waistlock, drive, apex,
  release, impact, kneel, finish) in game, opposite, and reverse-casting
  angles, inspected before the full render.
- `miss-blocked-keys.png`: miss/blocked keys, game and opposite angles.
- Continuous actual-model GIFs (game poser, sourceQualityModels Kojiro
  Sakamoto / Tane Whakatau, 24 fps, full bodies/boots/mat): hit 61 frames,
  miss 33, blocked 34, each in both castings (`-reverse`) plus opposite
  camera (`-opposite`).

Checks: strict `move:check` ok; reference strip ok; focused vitest
moveFile+moveValidation 108 passed; prettier ok. `move:clips` advisory:
302 capsule intervals on the reference rigs (waistlock/roll contact and
inherited limb targets; advisory only, not a mesh test).

Residual: waistlock entry is compact and the defender folds deep before the
drive; legal in-game proof and Josh visual decision still required before
Ready.
