# Solar Flare Slam #439 evidence

Authored empty Draft `moves/solar_flare_slam.json` (Military Press Slam),
rules preserved (grapple, foe standing, stamina 28, momentum 25, power 1.5,
foeHealthMax 65, myStaminaMin 35). Kept Draft; no merge/deploy. Shared
plumbing untouched; only the move file and this evidence folder changed.

Reference studied before authoring: Albert gorilla press slam on Kane,
https://www.youtube.com/watch?v=a83Cgz4KVMI (extracted frames: scoop about
3.5-5 s, horizontal overhead hold about 5.5-7.75 s, release about 8.0 s,
falling 8.25 s, mat impact about 8.5 s) and Goldberg pressing Scott Steiner
for reps, https://www.youtube.com/watch?v=gQBG_YtkJuQ (overhead lowering and
re-extension visible from about 2.5 s; this move uses exactly one pump).
Repo sheet `docs/moves/solar_flare_slam.md` supplied the one-pump, flare,
kneeling follow-through and victory-pose constraints.

Outcomes:

- Hit (4.02 s, standing/down): scoop, face-up horizontal carry, press to
  full extension at 1.47 s, one pump down to 1.72 s and back up at 1.97 s,
  overhead hold, throw/release at 2.56 s with limbs spread, upper-back
  impact at 2.84 s (`impact`, slam), kneeling follow-through, rise to a
  both-arms victory pose, then guard while defender stays down.
- Miss (1.35 s, standing/standing): defender slips clear sideways as the
  scoop closes, attacker presses empty air at 0.68 s, drops to one knee on
  empty mat (`empty_kneel`, whoosh at 0.95 s), recovers to guard; defender
  stays clear and standing in both angles.
- Blocked (1.45 s, standing/standing): scoop forms, defender braces and
  dead-weights, press stalls at 0.68 s (`stall`, hit), attacker sets him
  down and pushes off, both reset to guard.

Evidence: continuous actual-model GIFs (game poser, sourceQualityModels
Kojiro Sakamoto / Tane Whakatau) at 24 fps, full bodies including boots and
mat: hit (98 frames), miss (34) and blocked (36) in both castings from the
game angle, plus opposite angle. `hit-keys.png` labels
start/scoop/carry/extend/pumpDn/pumpUp/hold/release/impact/kneel/victory/
finish in game, opposite and reverse-game rows; `miss-blocked-keys.png`
labels miss and blocked keys in game and opposite rows. Key stills both
angles inspected before the full render.

Checks:

- Strict `move:check moves/solar_flare_slam.json` ok.
- `move:clips` advisory: 43 capsule overlap intervals. Advisory only.
- Reference strip ok. Focused vitest (moveFile/moveValidation/
  moveGameFiles/moveNames): 127 passed, 1 unrelated timeout in
  top_rope_shooting_star_press prone test under render load.
- Prettier format check ok on changed files. Hosted CI is the authority
  for the full check.

Residuals: kneeling follow-through reads lower and wider than a clean
one-knee landing in the game angle; legal in-game match proof and Josh
visual decision still required before Ready. Independent different-model
review requested.
