# Cross Armbar (#453) evidence

Author: muse, model Muse Spark 1.3 (Meta). Draft only, no merge/deploy.
Shared plumbing untouched; only `moves/anchor_armbar.json` and this
evidence folder. Empty Draft authored (rules, name, category and Draft
status unchanged), following the historical sheet in
`docs/moves/anchor_armbar.md`: attacker steps to the supine defender's
near shoulder, captures the near wrist in both hands, swings one leg
across the face and the other across the chest, seats tight against the
shoulder with the trapped arm between the thighs, then rocks backward
in two stages (first pull `heldLoopFrom` to held maximum recline
`heldPose`), separate release, defender cradles the arm, attacker
stands clear; ends standing/down. No tap or surrender gesture in the
held/wrench loop. Miss: defender rolls away before the wrist is
secured. Blocked: defender clasps his own hands and braces with knees
up, attacker withdraws. Miss/blocked end standing/down.

Reference studied before animating: Alberto Del Rio locks the Cross
Armbreaker on Dolph Ziggler, https://www.youtube.com/watch?v=pqzcCglVl-Q
(29.97 fps, downloaded and frame-inspected): defender supine, wrist
captured about 112.5 s, seat and leg swing across the body about
113.5 s, lock impact about 114.0 s (frame ~3417) with the attacker
seated perpendicular, legs scissoring the trapped arm, reclining back
with the wrist held to his chest, sustained pressure, then release
about 115.5 s. The authored hit keeps that capture, perpendicular
seat, leg scissor, recline and release.

- `hit-keys.png`: key stills (start, step, capture, leg over, seat
  lock, first pull, held, clear) in game, opposite, and
  reverse-casting rows, inspected before the full render.
- `miss-blocked-keys.png`: miss/blocked keys, game and opposite rows.
- Continuous actual-model GIFs (game poser, sourceQualityModels Kojiro
  Sakamoto / Tane Whakatau, 24 fps, full bodies/boots/mat): hit 73
  frames, miss 32, blocked 39, each in both castings (`-reverse`) plus
  opposite camera (`-opposite`). Continuous hit sequence inspected in
  strips in all three views; no teleporting, floor penetration or
  height jumps seen.

Checks: strict `move:check` ok; reference strip ok; format ok.
`move:clips` advisory: 199 capsule overlap intervals on the reference
rigs (wrist grips, thigh-over-face/chest contact and the seated
scissor; advisory only, not a mesh test).

Residual: in the game angle the trapped forearm is partly behind the
attacker's thigh at maximum recline (clearer in reverse/opposite);
legal in-game proof and Josh visual decision still required before
Ready.
