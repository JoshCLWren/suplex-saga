# Exploder Suplex #434 evidence

Completed hit-only Draft `moves/exploder_suplex.json`, rules preserved
(grapple, foe standing, stamina 22, momentum 10, power 1.3, foeHealthMax 80).
Kept Draft; no merge/deploy.

Reference studied before authoring miss/blocked: Taz T-bone/exploder suplex
https://www.youtube.com/watch?v=WmZNjSylNcg (extracted frames: clinch about
10.25 s, lift/arch 10.5-11 s, defender inverted over shoulder about 11.25 s,
upper-back impact about 11.5 s) plus Jun Akiyama exploder replay
https://www.youtube.com/watch?v=f5UaPeFVjZQ (clinch/scoop/arch about 20-24 s,
impact about 24.5 s, top-rope variant) and repo sheet
`docs/moves/exploder_suplex.md`.

Outcomes:
- Hit (1.93 s, standing/down, existing track preserved): duck under, right
  arm wraps upper back/neck, left forearm scoops right thigh, load, lift,
  arch and throw diagonally over the shoulder, defender upper-back impact at
  0.93 s (`impact`, slam), attacker down beside him, then rises to guard
  while defender stays down.
- Miss (1.10 s, standing/standing): defender slips the wrap and steps clear
  sideways, attacker scoops empty air and arches through an empty throw
  (`empty_arch`, whoosh), recovers to guard.
- Blocked (1.08 s, standing/standing): wrap and scoop caught, defender
  braces and dead-weights the load, lift stalls at 0.56 s (`stall`, hit),
  defender shoves attacker off, both reset to guard.

Evidence: continuous actual-model GIFs (game poser, sourceQualityModels
Kojiro Sakamoto / Tane Whakatau) at 24 fps, full bodies including boots and
mat: hit (48 frames), miss (28) and blocked (27) in both castings from the
game angle, plus opposite angle. `hit-keys.png` labels
start/scoop/load/lift/arch/release/impact/settle/rise/finish in game,
opposite and reverse-game rows. Key stills both angles inspected before the
full render.

Checks:
- Strict `move:check moves/exploder_suplex.json` ok.
- `move:clips` advisory: 16 capsule overlap intervals. Advisory only.
- Actual-model physical check (focused keys scoop_start/frame_15/a_falls/
  impact/frame_33/finish, both castings): wrap/scoop/drape contacts pass at
  scoop/load (gaps 0.001-0.070 m vs 0.07 tolerance; contact spans shortened
  to frame_18 where release actually begins). Measured landing floor
  penetration fixed by raising attacker hips 0.065 m and defender hips
  0.035 m on down poses; impact/settle/finish floor and endings then pass
  both castings (worst 0.026 m). Capsule overlap remains unknown, overall
  unknown by design.
- Format check ok. Hosted CI is the authority for full check.

Residuals: legal in-game match proof and Josh visual decision still required
before Ready. Independent different-model review requested.
