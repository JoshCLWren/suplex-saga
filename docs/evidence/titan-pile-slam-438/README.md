# Titan Pile Slam #438 evidence

Completed hit-only Draft `moves/titan_pile_slam.json` (Sit-Out Tombstone Slam),
rules preserved (grapple, foe standing, stamina 28, momentum 25, power 1.5,
foeHealthMax 65, myStaminaMin 35). Kept Draft; no merge/deploy.

Reference studied before authoring miss/blocked: Undertaker jumping Tombstone
on Shawn Michaels, WrestleMania 26 replay in
https://www.youtube.com/watch?v=lNBCF7AKJGA (extracted frames: inverted
display held against chest about 1516-1517.5 s, hop/drop about 1518 s,
kneeling impact/down about 1518.5 s; second replay angle inverted
1520-1521.5 s, impact about 1522.5 s) plus repo sheet
`docs/moves/titan_pile_slam.md` (waist-lock entry, inverted display, two-foot
hop, knees first, upper-back impact with head clear, spill to back, rise).

Outcomes:
- Hit (2.5 s, standing/down, existing track preserved): shoulder press-down,
  waist lock, lift to inverted display against chest, hop, drop to knees,
  defender upper-back impact at 1.433 s (`impact`, slam), spill onto back,
  attacker rises to guard while defender stays down.
- Miss (1.45 s, standing/standing): defender slips sideways/back before the
  waist lock closes, attacker lifts and hops with empty clasped hands and
  drops to his knees on empty mat (`empty_drop`, whoosh at 1.08 s), recovers
  to guard; defender stays clear and standing in both angles.
- Blocked (1.3 s, standing/standing): waist lock forms, defender braces and
  dead-weights with hands on attacker thighs, lift stalls at 0.72 s (`stall`,
  hit), release and push-off, both reset to guard.

Evidence: continuous actual-model GIFs (game poser, sourceQualityModels
Kojiro Sakamoto / Tane Whakatau) at 24 fps, full bodies including boots and
mat: hit (61 frames), miss (36) and blocked (33) in both castings from the
game angle, plus opposite angle. `hit-keys.png` labels
start/lock/lift/inverted/hop/drop/impact/settle/rise/finish in game,
opposite and reverse-game rows; `miss-blocked-keys.png` labels miss and
blocked keys in game and opposite rows. Key stills both angles inspected
before the full render.

Checks:
- Strict `move:check moves/titan_pile_slam.json` ok.
- `move:clips` advisory: 38 capsule overlap intervals (24 in the pre-existing
  hit track alone). Advisory only.
- Focused vitest (moveFile/moveValidation/moveGameFiles/moves): 135 passed,
  1 unrelated timeout in top_rope_shooting_star_press prone test under render
  load.
- Format check ok. Physical checker blocked in this shell only by missing
  `three-mesh-bvh` package; hosted CI is the authority for full check.

Residuals: legal in-game match proof and Josh visual decision still required
before Ready. Independent different-model review requested.
