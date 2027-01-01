# Avalanche Driver / Michinoku Driver (#575) evidence

Author: muse, model Muse Spark 1.3 (Meta). Draft only, no merge/deploy.
Shared plumbing untouched; only `moves/avalanche_driver.json` and this
evidence folder. Empty Draft authored (rules, name, category and Draft
status unchanged), following `docs/moves/avalanche_driver.md`: scoop load,
inversion shifted onto the near shoulder with the defender's head hanging
beside the attacker's hip, visible left-hand thigh-grip adjustment
(1.30 s) and re-clamp display (1.52 s), dip, two-foot jump (1.90 s), legs
shoot forward into a seated landing, defender's shoulders strike beside
the attacker's hip at impact 2.28 s with legs folding overhead, crumple,
unfold, attacker rises to guard; ends standing/down. Miss: defender slips
out of the scoop, attacker lifts and sit-outs empty (`empty_impact`,
1.52 s), lands seated and rises; ends standing/standing. Blocked:
defender braces in the load, stalls the lift (`stall`, 0.92 s) and shoves
off; ends standing/standing.

Reference studied before animating, frame by frame (135 frames): Taka
Michinoku Michinoku Driver, scoop lift turning the defender upside down
beside the torso, brief inverted hold, sit-out drop with the defender's
neck/shoulders beside the hip and legs folding overhead, impact frame 98,
https://www.youtube.com/watch?v=oqqvZBrIaYk
This draft keeps the repo sheet's near-shoulder offset, thigh-grip
adjustment and jump, which the short clip compresses.

- `hit-keys.png`: key stills (start, load, inversion, grip_adjust,
  display, jump, apex, impact, crumple, finish) in game, opposite, and
  reverse-casting rows, inspected before the full render. Full bodies,
  boots and mat in frame in both angles and both castings; defender hangs
  beside the torso rather than centred like a tombstone, and the seated
  landing is beside the hip, not between the legs.
- `miss-blocked-keys.png`: miss/blocked keys, game and opposite rows.
  Miss sit-out lands empty with the defender standing clear; blocked
  stalls in the bent load and shoves off to standing.
- Continuous actual-model GIFs (game poser, sourceQualityModels Kojiro
  Sakamoto / Tane Whakatau, 24 fps, full bodies/boots/mat): hit 83 frames,
  miss 60, blocked 40, each in both castings (`-reverse`) plus opposite
  camera (`-opposite`). Continuous sequences inspected in strips; no
  teleporting, floor penetration or height jumps seen.

Checks: strict `move:check` ok; `move:clips` advisory 113 capsule overlap
intervals on the reference rigs (mostly grip/support proximity during the
scoop, inversion and seated landing; advisory only, not a mesh test);
reference strip ok. Focused tests (moveFile, moveGameFiles, moves,
moveValidation) 136 passed. Format and hosted check results are in the
PR body.

Residual: during the load the defender's head passes close to the
attacker's thigh in the game angle, and the blocked shove reads more from
the stall/release than from visible hand contact; legal in-game proof and
Josh visual decision still required before Ready.
