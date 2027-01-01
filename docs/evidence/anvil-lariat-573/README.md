# Anvil Lariat / Running Clothesline (#573) evidence

Author: muse, model Muse Spark 1.3 (Meta). Draft only, no merge/deploy.
Shared plumbing untouched; only `moves/anvil_lariat.json` and this evidence
folder. Empty Draft authored (rules, name, category and Draft status
unchanged), following `docs/moves/anvil_lariat.md`: heavier low-windup
running clothesline, broad level right arm opens late with no high windup,
forearm across the upper chest at impact 0.78 s, defender recoils into a
heavy back bump with legs kicking up, attacker runs past in a clear lane,
decelerates and turns back to guard; ends standing/down. Miss: defender
ducks under the level arm (`empty_air`, 0.78 s), attacker passes by and
turns back, defender rises; ends standing/standing. Blocked: defender
catches the forearm on raised guard forearms (`catch`, 0.78 s), braces and
staggers back, shoves the attacker off; ends standing/standing.

Reference studied before animating, frame by frame (33 frames): JBL's
Clothesline From Hell on Eddie Guerrero,
https://media1.tenor.com/m/KlXCyxxD1iIAAAAd/jbl-john-bradshaw-layfield.gif
(page: https://tenor.com/view/jbl-john-bradshaw-layfield-clothesline-from-hell-eddie-guerrero-wwe-gif-16770023).
Run-in frames 14-17 with the arm opening late and level, contact across the
neck/upper chest at frame 18, receiver airborne and flipping back frames
19-22, back landing with legs up frames 23-28. This draft keeps the repo
sheet's heavier chest-height version and planted deceleration instead of
JBL's kneeling fall-through.

- `hit-keys.png`: key stills (start, arm opens, drive, impact, recoil,
  back bump, finish) in game, opposite, and reverse-casting rows,
  inspected before the full render; the strike arm was mirrored to the
  camera side after the first key pass hid it behind both bodies. Full
  bodies, boots and mat in frame in both angles and both castings.
- `miss-blocked-keys.png`: miss/blocked keys, game and opposite rows.
  Miss arm passes over the ducking defender; blocked forearm stops on the
  raised guard.
- Continuous actual-model GIFs (game poser, sourceQualityModels Kojiro
  Sakamoto / Tane Whakatau, 24 fps, full bodies/boots/mat): hit 46 frames,
  miss 43, blocked 36, each in both castings (`-reverse`) plus opposite
  camera (`-opposite`). Continuous sequences inspected in strips; no
  teleporting, floor penetration or height jumps seen.

Checks: strict `move:check` ok; `move:clips` advisory 45 capsule overlap
intervals on the reference rigs (forearm/chest and guard-catch contact plus
close pass-by proximity; advisory only, not a mesh test); reference strip
ok. Focused tests, format and hosted check results are in the PR body.

Residual: at impact the forearm reads across the upper chest/neck in the
opposite angle and is partly occluded by the defender's shoulder in the
game angle; legal in-game proof and Josh visual decision still required
before Ready.
