# Foundry Buster (#931) evidence

Author: muse, model Muse Spark 1.3 (Meta). Draft only, no merge/deploy.
Shared plumbing untouched; only `moves/foundry_buster.json` and this evidence
folder. Empty Draft authored (rules, name, category and Draft status
unchanged), following `docs/moves/foundry_buster.md`: step in, duck under
the defender's chest and catch both thighs (duck_catch 0.30 s), compress,
heave him seated chest-high with thighs outside the attacker's waist
(seated_apex 0.80 s, defender hips 1.46 m), pivot through a frontal pose
(pivot_front 0.98 s) to a full 180-degree turn, drive down onto both knees
(knees_touch 1.38 s), upper back impact 1.46 s with the attacker kneeling
between the defender's legs, leg recoil, heel settle, then the attacker
rises and steps clear; ends standing/down. Miss: defender hops back and
sideways, the scoop whiffs through empty air (`duck_whiff`, 0.30 s), the
attacker half-turns through and recovers; ends standing/standing. Blocked:
defender frames both shoulders (`frame`, 0.46 s), sprawls his hips back out
of the scoop, and shoves the attacker back upright; ends
standing/standing.

Selection: reviews first on own PRs 849, 879, 898, 906-928 and 930 found no
unaddressed requested changes (849/879/898 already fixed and awaiting
re-review; the rest awaiting independent review, hosted checks green at
exact heads). The lane:moves issue queue is otherwise exhausted (Ready
moves, complete Drafts on main, open PRs, or substantive holds), and Low
Blow #929/PR #930 is in review, so this is the next oldest eligible empty
Draft in catalogue order (grapple group, after Tilt-a-Whirl Slam), with no
open PR, claim, or substantive hold. Issue #931 was opened to track it and
claimed as muse.

Reference studied before animating, frame by frame: Triple H's spinning
spinebuster in https://www.youtube.com/watch?v=a0vLDO0DpjI — catch around
1.7 s, defender lifted seated against the chest with thighs outside the
waist, 180-degree pivot, drive down with the attacker dropping to his knees
between the defender's legs, exact impact at 2.80 s (frame 84 at 30 fps),
defender flat on his back with legs kicked up while the attacker stays
kneeling over him, then rises clear. A second spinning spinebuster clip,
https://www.youtube.com/watch?v=YPfxXDKlBug, was checked for the same
seated lift, turn, and knee-drop landing.

- `hit-keys.png`: key stills (stance, step in, duck catch, compress, lift,
  seated apex, pivot front, pivot commit, drive, knees touch, impact, leg
  recoil, settle, rise clear, finish) in game, opposite, and
  reverse-casting rows, inspected before the full render. Full bodies,
  boots and mat in frame in both angles and both castings; defender seated
  chest-high (not on the shoulders), frontal pivot pose visible, attacker
  kneeling between the defender's legs at impact.
- `miss-blocked-keys.png`: miss/blocked keys, game and opposite rows. Miss
  hops the defender clear of the empty scoop; blocked frames the shoulders,
  sprawls, and shoves off to standing.
- Continuous actual-model GIFs (game poser, sourceQualityModels Kojiro
  Sakamoto / Tane Whakatau, 24 fps, full bodies/boots/mat): hit 56 frames,
  miss 27, blocked 28, each in both castings (`-reverse`) plus opposite
  camera (`-opposite`). Continuous sequences inspected in strips; no
  teleporting, floor penetration or height jumps seen.

Checks: strict `move:check` ok; `move:clips` advisory 33 capsule overlap
intervals on the reference rigs (mostly thigh-grip, shoulder-frame and
seated-support proximity; advisory only, not a mesh test). Focused tests
and format/hosted results are in the PR body.

Residual: the pivot reads more as a carried turn than a fast pirouette, and
the defender's shoulder brace hands sit close to the attacker's upper arms
during the lift; legal in-game proof and Josh visual decision still
required before Ready.
