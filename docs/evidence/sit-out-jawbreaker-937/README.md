# Sit-Out Jawbreaker (#937) evidence

Author: muse, model Muse Spark 1.3 (Meta). Draft only, no merge/deploy.
Shared plumbing untouched; only `moves/crown_breaker.json` and this
evidence folder. Empty Draft authored (rules, name, category and Draft
status unchanged), following `docs/moves/crown_breaker.md`: boot to the
stomach (`kick_impact` 0.44 s), defender folds, attacker turns back to
him and closes the three-quarter facelock with the jaw over the right
shoulder (`facelock_set` 1.00 s), brief load, abrupt seated drop (not a
flat-back cutter) with jaw striking shoulder at impact 1.40 s,
compression, defender rebounds backward through airborne back to a
flat-back landing (`back_impact` 2.02 s), leg recoil, attacker rolls
clear and rises; ends standing/down. Miss: defender steps back and
sideways, the boot whiffs (`kick_whiff` 0.44 s), the turn and facelock
find nobody and the attacker sits empty before recovering; ends
standing/standing. Blocked: defender catches the kicking boot
(`kick_catch` 0.44 s) and shoves the attacker back (`shove_off`
0.72 s); ends standing/standing.

Selection: reviews first on own PRs through #936 found no unaddressed
requested changes (all awaiting independent review, hosted checks
green at exact heads; older holds released). Sit-Out Jawbreaker is the
next eligible empty Draft in catalogue order after Running Cutter,
with no open PR, claim, or substantive hold. Issue #937 was opened to
track it and claimed as muse.

Reference studied before animating, frame by frame: Stone Cold Steve
Austin's Stunner on Mr. McMahon in
https://www.youtube-nocookie.com/embed/wJ1S3gGywxQ — boot to the gut
at about 58.0 s, defender folds, turn and three-quarter facelock,
seated drop with exact impact frame 1795 at 29.97 fps (59.90 s),
defender rebounds backward flat on his back and the attacker stays
seated before rolling clear. Lateral separation (attacker closer to
camera, jaw visible beyond the shoulder) and the rebound/settle
follow the repo sheet in `docs/moves/crown_breaker.md`.

- `hit-keys.png`: key stills (stance, kick chamber, kick impact, fold,
  turn, facelock set, load, sit drop, impact, compression, rebound,
  airborne back, back impact, leg recoil, roll clear, finish) in game,
  opposite, and reverse-casting rows, inspected before the full
  render. Full bodies, boots and mat in frame in both angles and both
  castings; boot connects before the fold, facelock closes before the
  drop, seated impact with defender kneeling into the shoulder, then
  a separated backward rebound to flat back.
- `miss-blocked-keys.png`: miss/blocked keys, game, opposite, and
  reverse rows. Miss steps the defender clear of the boot and the
  empty sit; blocked catches the boot and shoves to standing.
- Continuous actual-model GIFs (game poser, sourceQualityModels Kojiro
  Sakamoto / Tane Whakatau, 24 fps, full bodies/boots/mat): hit 70
  frames, miss 41, blocked 34, each in both castings (`-reverse`)
  plus opposite camera (`-opposite`). Continuous sequences inspected
  in strips; no teleporting, floor penetration or height jumps seen.

Checks: strict `move:check` ok; `move:clips` advisory 151 capsule
overlap intervals on the reference rigs (mostly facelock arm/head and
close-body proximity through the catch and drop; advisory only, not a
mesh test). Focused tests and format/hosted results are in the PR
body.

Residual: the facelock and impact bodies are close, with the hook arm
near the defender's head/chest capsules, before the separated
rebound; legal in-game proof and Josh visual decision still required
before Ready.
