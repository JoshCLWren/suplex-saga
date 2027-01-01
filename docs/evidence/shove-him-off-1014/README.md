# Shove Him Off #1014 evidence

Completed the empty typed Draft `moves/shove_him_off.json` as a Ready candidate.
Rules preserved exactly: category `toprope`, foe `on_top_rope`, stamina 8, momentum 0,
power 1.2. Existing knock-off semantics untouched (`src/systems/knockOff.ts`: a landed
shove against a man up top puts him down and costs his next turn). No merge/deploy;
Josh visual decision and independent different-model review still required.

Reference studied before animating: Giovanni Vinci pushes Nathan Frazer off the top
rope, WWE NXT, Aug 2, 2022,
https://www.youtube.com/watch?v=ns0CoLQNywE (185 s highlight). Full video download was
blocked (HTTP 403 / bot check), so the storyboard frames were extracted and inspected:
Frazer perched on the turnbuckle at about 2:04, Vinci's push at about 2:06-2:07,
Frazer tumbles backward into the ring and lands on his back near the corner at about
2:08, legs up, while the pusher stays upright. WWE's own recap confirms the read:
"Vinci pushed Frazer off the top rope and sent him tumbling to the mat"
(https://www.wwe.com/shows/wwenxt/wwe-nxt-aug-2-2022). The authored fall follows that
shape: chest shove, backward topple, diagonal back landing inside the corner, attacker
steps down clear and ends upright. It is theatrical wrestling, not a real-world push
off a height onto a floor.

Outcomes (all start grounded attacker, defender perched on the pad at corner-relative
forward -0.14, up 2.06, feet on the pad top at up 1.30, hands gripping the ropes):
- Shared approach: three-stride gait from the start mark to the corner base, grip,
  bottom rope, middle rope, brace. Anchors mirror `climbMotion` rope heights
  (bottom 0.40, middle 0.75, pad top 1.30).
- Hit (3.38 s, standing/down): two open palms to the defender's chest at
  `shove_contact` 2.04 s (hit sound), defender rocks back, topples diagonally
  (facing 180 to 140, pitch to -90, no roll or flip), lands flat on his back on the
  mat inside the corner at 2.74 s, attacker steps down to the mat and finishes upright.
- Miss (3.18 s, standing/on_top_rope): defender sidesteps along the pad, the shove
  passes empty (`empty_shove`, whoosh), attacker recovers his grip, steps down,
  defender stays perched.
- Blocked (2.94 s, standing/on_top_rope): defender catches both wrists (`catch`, hit
  sound), shoves the attacker back off the ropes, attacker drops to the mat, lands on
  his feet and resets upright, defender stays perched.

Evidence: continuous actual-model GIFs (game `filePlayback` poser, source-quality
Kojiro Sakamoto / Tane Whakatau) at 24 fps for hit, miss and blocked in both castings
from the game angle and the opposite angle, plus front and side key stills at the
critical poses (start, corner base, climb, brace, shove contact, topple, fall,
landing, finish) inspected before the full render. Proof renders add pad/post/ropes
at the authoring anchors only; no media is committed.

Checks:
- `pnpm move:check moves/shove_him_off.json` ok.
- `pnpm move:clips moves/shove_him_off.json`: 48 capsule overlap intervals
  (1.80 m reference rigs), worst 8-9 cm at the blocked wrist catch and the hit topple
  where the defender's thigh passes the attacker's chest/arm. Advisory only, not a
  mesh test; no interval was suppressed.
- Physical diagnostic (`tools/moves/physical.ts`, actual models, both castings):
  hand-to-chest sampled separation at `shove_contact` passes at about 0.001 m in both
  castings. Remaining measured failures are floor-vertex advisories during gait
  transitions (about 0.04-0.09 m, comparable to Ready-move benchmarks in
  `docs/move-physical-check.md`) and the defender's lowest vertex at landing/settle;
  ending support passes, miss/blocked perched endings are unknown by design.
- Deterministic guards run on the authored file: rules and end states preserved, no
  pitch beyond 100 degrees or roll beyond 35 (no half-roll, twist or fold), hips speed
  at most 3.5 m/s except the gravity fall, no upward height pop, attacker finishes
  upright, hit defender finishes flat, shove contacts declared on the chest.
- `pnpm format:check` ok. `pnpm check`: 1512 passed, 1 failed in full parallel runs;
  the failure is an unrelated `top_rope_shooting_star_press` prone-orientation test
  timing out at 5 s under load (it passes alone in about 2.5 s and does not touch
  this move). CI on the PR is the authority.

Residuals: capsule advisories above; the defender's diagonal fall is a theatrical
back bump into the corner, not a fall to the floor; legal in-game match proof at
390x844 and Josh's visual decision are still required before this goes live.

Landing-footprint correction (independent review on PR #1028): the fall/settle
trajectory and attacker step-down were reworked so the receiver lands flat on a
diagonal clear of the post and the attacker drops off the ropes and backs past
the receiver's feet through a new `step_clear` pose, instead of standing over
the receiver's thigh/torso footprint. Deterministic guard
`tests/shoveHimOffLanding.test.ts`: receiver segment (estimated head to feet
midpoint) keeps attacker mat-level feet and hips at least 0.55 m clear at
landing/step_clear/settle/finish, head at least 0.55 m from the post, receiver
flat on the mat, interpolated fall clearance at least 0.45 m once near the mat,
and attacker hips past the receiver's feet at finish for visible separation in
side projection. The pre-fix file measured about 0.25 m attacker clearance and
0.22 m head-to-post and fails this guard. Sampled authored geometry only, not a
mesh collision proof. Continuous 24 fps actual-model proof (Kojiro/Tane both
castings, game and opposite angles, hit/miss/blocked) was re-rendered and the
landing/finish frames inspected; GIFs are shared outside Git, no media
committed. `move:check` ok; `move:clips` 43 capsule overlap intervals (down
from 48), warnings not suppressed. Josh's visual decision and independent
re-review of the new head are still required; no merge/deploy by the author.
