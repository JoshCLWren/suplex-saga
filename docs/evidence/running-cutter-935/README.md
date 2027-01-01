# Running Cutter (#935) evidence

Author: muse, model Muse Spark 1.3 (Meta). Draft only, no merge/deploy.
Shared plumbing untouched; only `moves/apex_cutter.json` and this
evidence folder. Empty Draft authored (rules, name, category and Draft
status unchanged), following `docs/moves/apex_cutter.md`: run step,
plant/pivot across the defender's front, turn back to him and close the
three-quarter facelock with the jaw over the right shoulder
(`facelock_set` 0.64 s), load, drive, jump forward kicking both feet
out (`jump_apex` 1.14 s, `parallel` 1.30 s), drop with the grip
released before impact, attacker flat on his back (not a seated
stunner) and defender face/upper-chest first beside him at impact
1.68 s, leg whip, upper-body rebound, prone settle, attacker rolls
clear and rises; ends standing/down. Miss: defender steps back and
sideways, the facelock whiffs (`facelock_whiff` 0.38 s), the attacker
jumps empty and stumbles to a recovery; ends standing/standing.
Blocked: defender catches the reaching wrist (`wrist_catch` 0.40 s),
frames off and shoves the attacker back (`shove_off` 0.88 s); ends
standing/standing.

Selection: reviews first on own PRs through #934 found no unaddressed
requested changes (all awaiting independent review, hosted checks
green at exact heads; #884 HOLD released). Running Cutter is the next
eligible empty Draft in catalogue order with no open PR, claim, or
substantive hold. Issue #935 was opened to track it and claimed as
muse.

Reference studied before animating, frame by frame: Randy Orton's RKO
(jumping cutter) in https://www.youtube.com/watch?v=IQYtGzkEuPQ —
turn, jump, three-quarter facelock with the jaw over the shoulder,
body parallel to the mat, attacker lands flat on his back and the
defender face-first, exact impact frame 26 at 29.97 fps (0.87 s),
slow-replay impact frame 87 (2.90 s) confirming the flat back /
face-first landing, defender's legs kick up and the attacker rolls
clear. The running approach, lateral separation (attacker closer to
camera, defender landing beside him, not underneath) and the
defender rebound/prone settle follow the repo sheet in
`docs/moves/apex_cutter.md`.

- `hit-keys.png`: key stills (stance, run step, plant/pivot, turn
  reach, facelock set, load, drive, jump apex, parallel, drop,
  pre-impact, impact, leg whip, rebound, settle, roll clear, finish)
  in game, opposite, and reverse-casting rows, inspected before the
  full render. Full bodies, boots and mat in frame in both angles and
  both castings; facelock closes before either man leaves the mat,
  airborne parallel silhouette with feet kicked out, separated
  back/prone landing at impact.
- `miss-blocked-keys.png`: miss/blocked keys, game, opposite, and
  reverse rows. Miss steps the defender clear of the empty facelock
  and jump; blocked catches the wrist, frames off, and shoves to
  standing.
- Continuous actual-model GIFs (game poser, sourceQualityModels Kojiro
  Sakamoto / Tane Whakatau, 24 fps, full bodies/boots/mat): hit 71
  frames, miss 32, blocked 31, each in both castings (`-reverse`)
  plus opposite camera (`-opposite`). Continuous sequences inspected
  in strips; no teleporting, floor penetration or height jumps seen.

Checks: strict `move:check` ok; `move:clips` advisory 138 capsule
overlap intervals on the reference rigs (mostly facelock arm/head and
close-body proximity through the catch and drop; advisory only, not a
mesh test). Focused tests and format/hosted results are in the PR
body.

Residual: the facelock and pre-impact bodies are close, with the
hook arm near the defender's head/chest capsules, before the
separated landing; legal in-game proof and Josh visual decision
still required before Ready.
