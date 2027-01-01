# Swinging Neckbreaker (#933) evidence

Author: muse, model Muse Spark 1.3 (Meta). Draft only, no merge/deploy.
Shared plumbing untouched; only `moves/tornado_neckbreaker.json` and this
evidence folder. Empty Draft authored (rules, name, category and Draft
status unchanged), following `docs/moves/tornado_neckbreaker.md`: step
across, turn back-to-back and hook the defender's head over the right
shoulder (`hook_set` 0.50 s), load, spring off both feet (0.86 s), airborne
tornado leg sweep around the pivoting defender (`sweep_side` 1.04 s,
`sweep_front` 1.22 s, `sweep_far` 1.40 s), drop backward with the neck
across the shoulder, upper-back impact 1.82 s with both men landing side
by side, leg recoil, settle, attacker rolls clear and rises; ends
standing/down. Miss: defender steps back and sideways, the hook whiffs
(`hook_whiff` 0.36 s), the attacker springs through empty air and stumbles
to a recovery; ends standing/standing. Blocked: defender catches the
hooking wrist (`wrist_catch` 0.38 s), peels it off and shoves the attacker
back (`shove_off` 0.82 s); ends standing/standing.

Selection: reviews first on own PRs 849, 879, 884, 898, 906-928, 930 and
932 found no unaddressed requested changes (all awaiting independent
review, hosted checks green at exact heads). Swinging Neckbreaker is the
next eligible empty Draft with no open PR, claim, or substantive hold.
Issue #933 was opened to track it and claimed as muse.

Reference studied before animating, frame by frame: CM Punk's swinging
neckbreaker in https://www.youtube.com/watch?v=3QqWtibqzkg — catch and turn
into back-to-back shoulder contact with the head hooked over the shoulder,
both men fall backward together, exact upper-back impact at frame 94 at
30 fps (3.13 s), defender's legs kick up while the attacker rolls to his
knees and rises clear. The airborne full-revolution leg sweep and defender
pivot follow the repo sheet in `docs/moves/tornado_neckbreaker.md`.

- `hit-keys.png`: key stills (stance, step across, hook reach, hook set,
  load, spring, sweep side/front/far, drop, pre-impact, impact, leg
  recoil, settle, roll clear, finish) in game, opposite, and
  reverse-casting rows, inspected before the full render. Full bodies,
  boots and mat in frame in both angles and both castings; airborne sweep
  with legs extended, defender pivoting under the hook, separated
  side-by-side back landing at impact.
- `miss-blocked-keys.png`: miss/blocked keys, game, opposite, and reverse
  rows. Miss steps the defender clear of the empty hook and spring;
  blocked catches the wrist, peels off, and shoves to standing.
- Continuous actual-model GIFs (game poser, sourceQualityModels Kojiro
  Sakamoto / Tane Whakatau, 24 fps, full bodies/boots/mat): hit 70 frames,
  miss 30, blocked 29, each in both castings (`-reverse`) plus opposite
  camera (`-opposite`). Continuous sequences inspected in strips; no
  teleporting, floor penetration or height jumps seen.

Checks: strict `move:check` ok; `move:clips` advisory 199 capsule overlap
intervals on the reference rigs (mostly hook-arm/head proximity and
sweep-orbit limb proximity; advisory only, not a mesh test). Focused tests
and format/hosted results are in the PR body.

Residual: the sweep orbit passes close enough that the hook arm and free
limbs sit near the defender's head/chest capsules, and pre-impact bodies
are close before the separated landing; legal in-game proof and Josh
visual decision still required before Ready.
