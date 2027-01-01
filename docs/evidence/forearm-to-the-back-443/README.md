# Forearm to the Back (#443) evidence

Author: muse, model Muse Spark 1.3 (Meta). Draft only, no merge/deploy.
Shared plumbing untouched; only `moves/forearm_to_the_back.json` and this
evidence folder. Existing hit track preserved (approach from behind, right
arm wound overhead, club across the shoulder blades, defender folds and
stumbles forward still turned away), with the impact forearm polished out
across the back and a named forearm-on-upper-back contact added. Miss and
blocked authored new: miss steps forward/side clear so the club whiffs
through empty space and the defender turns to face; blocked turns in with
both forearms up, the club lands on the guard, and the defender shoves the
attacker off. Both end standing/standing; hit ends standing/turned_away.
Draft status and behind/turned_away rules unchanged.

Reference studied before animating: Michael Elgin chest and back forearm
clubs, https://www.youtube.com/watch?v=uHykZUrSp9c (16.8 s, 29.97 fps).
Right arm wound overhead about 10.21-10.28 s, forearm clubbed down across
the upper back/shoulder blades at impact frame 310, about 10.34 s,
defender folds forward and stumbles through about 10.8 s; a second club
follows about 11.3 s and a closer replay shows the same overhead wind,
back contact and bent-double sell about 12.3-12.8 s. One club authored,
matching the existing hit timing (impact 0.60 s).

- `hit-keys.png`: key stills (start, approach, windup, impact,
  fold/stumble, finish) in game, opposite, and reverse-casting angles,
  inspected before the full render.
- `miss-blocked-keys.png`: miss/blocked keys, game and opposite angles.
- Continuous actual-model GIFs (game poser, sourceQualityModels Kojiro
  Sakamoto / Tane Whakatau, 24 fps, full bodies/boots/mat): hit 32 frames,
  miss 32, blocked 33, each in both castings (`-reverse`) plus opposite
  camera (`-opposite`).

Checks: strict `move:check` ok; reference strip ok (all outcomes);
focused vitest moveFile+moveValidation 108 passed; prettier ok.
`move:clips` advisory: 44 capsule overlap intervals on the reference rigs
(guard contact and the defender's turning arms/legs; advisory only, not a
mesh test).

Residual: in the game angle the impact forearm is partly hidden behind the
defender's torso (clear in opposite/reverse); legal in-game proof and Josh
visual decision still required before Ready.
