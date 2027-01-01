# Figure-Four Leglock (#455) evidence

Author: muse, model Muse Spark 1.3 (Meta). Draft only, no merge/deploy.
Shared plumbing untouched; only `moves/grindstone_leglock.json` and this
evidence folder. Empty Draft authored (rules, name, category and Draft
status unchanged), following the historical sheet in
`docs/moves/grindstone_leglock.md`: attacker bends at the supine
defender's feet, captures the near ankle in both hands, steps between
the legs and spins through a full turn, folds the near ankle across
the far knee, gathers the straight leg, seats backward with his shin
clamping the crossed ankle (seat-lock impact 1.96 s), first pull
`heldLoopFrom` to held maximum recline `heldPose` while the defender
sits up reaching, separate release untangling the knot, attacker
stands clear; ends standing/down. No tap or surrender gesture in the
held/wrench loop. Miss: defender kicks both feet away before the
ankle is secured, attacker staggers back. Blocked: defender sits up,
grabs his own shins and braces with knees up, then shoves the
attacker off. Miss/blocked end standing/down.

Reference studied before animating: Ric Flair figure-four leglock,
https://www.youtube.com/watch?v=Jq66ErC2Ngw (29.97 fps, downloaded
and frame-inspected): ankle capture about 62.2 s, step/spin through
the legs about 62.8 s, seat-drop lock impact about 63.3 s (frame
~1898) with the crossed ankle trapped under the attacker's shin,
reclined held pressure after. The authored hit keeps that capture,
spin, ankle cross, seat-back lock, recline and release.

- `hit-keys.png`: key stills (start, capture, step between, spin
  half, spin done, seat lock, first pull, held, clear) in game,
  opposite, and reverse-casting rows, inspected before the full
  render.
- `miss-blocked-keys.png`: miss/blocked keys, game and opposite rows.
- Continuous actual-model GIFs (game poser, sourceQualityModels
  Kojiro Sakamoto / Tane Whakatau, 24 fps, full bodies/boots/mat):
  hit 85 frames, miss 29, blocked 37, each in both castings
  (`-reverse`) plus opposite camera (`-opposite`). Continuous hit
  sequence inspected in strips in game and opposite views; no
  teleporting, floor penetration or height jumps seen.

Checks: strict `move:check` ok; format ok on the move file.
`move:clips` advisory: 233 capsule overlap intervals on the
reference rigs (ankle grips, crossed-leg knot and shin clamp
contact; advisory only, not a mesh test).

Residual: the crossed ankle and shin clamp read best in the opposite
and reverse views; in the game angle the knot is partly behind the
attacker's near thigh at maximum recline. Legal in-game proof and
Josh visual decision still required before Ready.
