# Low Blow (#929) evidence

Author: muse, model Muse Spark 1.3 (Meta). Draft only, no merge/deploy.
Shared plumbing untouched; only `moves/low_blow.json` and this evidence
folder. Empty Draft authored (rules, name, category and Draft status
unchanged), following `docs/moves/low_blow.md`: step in, drop onto the
right knee with the fist drawn down beside the hip (load 0.64 s), upward
swing between the defender's thighs, impact 0.78 s under the front of the
trunks, defender rises onto his toes, hands clamp over the groin, folds,
sinks to both knees (1.48 s), kneeling pause, tips forward, forearms then
chest land (mat impact 1.90 s), settles prone with head turned; ends
standing/down. Miss: defender hops back and turns his hips away, fist
whiffs through empty air (`whiff`, 0.78 s), attacker recovers standing;
ends standing/standing. Blocked: defender catches the striking wrist
(`catch`, 0.78 s), stalls it low, shoves the attacker back to standing;
ends standing/standing.

Selection: the lane:moves issue queue is exhausted (Ready moves, complete
Drafts on main, open PRs, or substantive holds such as Enzuigiri #579), so
this is the next oldest eligible empty Draft in catalogue order (strike
group), with no open PR or claim. Issue #929 was opened to track it.

Reference studied before animating, frame by frame: Shinsuke Nakamura's
kneeling low-blow uppercut on AJ Styles in the compilation
https://www.youtube.com/watch?v=lxSPIixQvJE — segment 0:59-1:04, attacker
drops to his knees in front of the standing defender, fist swings upward
between the thighs, exact impact at 1:01.3 (frame 1838 at 29.97 fps),
defender doubles and collapses while the attacker stays kneeling, then
rises. This draft keeps the repo sheet's one-knee drop, toe-rise recoil,
groin cover, successive knee landings and prone settle.

- `hit-keys.png`: key stills (start, plant, load, swing, impact, recoil,
  cover, fold, knees, pause, tip, mat impact, finish) in game, opposite,
  and reverse-casting rows, inspected before the full render. Full bodies,
  boots and mat in frame in both angles and both castings; the fist comes
  from below between the thighs, not a stomach punch, and the defender's
  hands cover the groin through the fold.
- `miss-blocked-keys.png`: miss/blocked keys, game and opposite rows.
  Miss hops the defender clear of the whiff; blocked catches the wrist
  low and shoves off to standing.
- Continuous actual-model GIFs (game poser, sourceQualityModels Kojiro
  Sakamoto / Tane Whakatau, 24 fps, full bodies/boots/mat): hit 52 frames,
  miss 36, blocked 36, each in both castings (`-reverse`) plus opposite
  camera (`-opposite`). Continuous sequences inspected in strips; no
  teleporting, floor penetration or height jumps seen.

Checks: strict `move:check` ok; `move:clips` advisory 66 capsule overlap
intervals on the reference rigs (mostly the striking arm's proximity to
the attacker's own torso/thigh during the kneeling swing and the
defender's overlapping cover hands; advisory only, not a mesh test).
Focused tests and format/hosted results are in the PR body.

Residual: the miss whiff fist reads small in the game angle, and the
attacker's planted foot lands close to the defender's lead boot at
impact; legal in-game proof and Josh visual decision still required
before Ready.
