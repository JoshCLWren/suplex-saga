# Tilt-a-Whirl Slam (#442) evidence

Author: muse, model Muse Spark 1.3 (Meta). Draft only, no merge/deploy.
Shared plumbing untouched; only `moves/tilt_a_whirl_slam.json` and this
evidence folder.

Reference studied before animating: Victoria/Tara tilt-a-whirl slam, TNA
Impact, https://tenor.com/view/victoria-tara-tilt-a-whirl-slam-tna-impact-gif-12397585
(44 frames, 60 ms each, 2.64 s). Scoop sideways across the front about
frames 0-8, swing around the waist frames 9-20, boots overhead through
inversion about frames 21-25, gathered face-up, back-first impact about
frame 26 (about 1.56 s), attacker kneeling beside the downed defender.
Repo sheet `docs/moves/tilt_a_whirl_slam.md` constraints retained: full
orbit across the front, behind and back into view, inversion without
hanging, face-up gather, kneeling drive, shoulder-blade impact, attacker
rises over the defender.

- `hit-keys.png`: key stills (start, scoop, sweep, inverted, emerge,
  gather, impact, finish) in game, opposite, and reverse-casting angles,
  inspected before the full render.
- `miss-blocked-keys.png`: miss/blocked keys, game and opposite angles.
- Continuous actual-model GIFs (game poser, sourceQualityModels Kojiro
  Sakamoto / Tane Whakatau, 24 fps, full bodies/boots/mat): hit 69 frames,
  miss 27, blocked 32, each in both castings (`-reverse`) plus opposite
  camera (`-opposite`).

Checks: strict `move:check` ok; reference strip ok; focused vitest
moveFile+moveValidation 108 passed; prettier ok. `move:clips` advisory:
284 capsule intervals on the reference rigs (orbit/grip contact; advisory
only, not a mesh test).

Residual: the gather reads compact with the defender low across the
attacker's front before the kneeling drive; legal in-game proof and Josh
visual decision still required before Ready.
