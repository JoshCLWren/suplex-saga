# Crossface (#456) evidence

Draft only, awaiting independent review and Josh visual approval. Model: Muse Spark 1.3 (muse).
Branch `muse/crossface-456` from main `7804e2f`. Typed `moves/undertow_crossface.json` only;
status stays `draft`, rules/timings/impact (pull 2.22 s), `heldLoopFrom` relax 2.52 s,
`heldPose` held 2.82 s and release unchanged. No shared engine, other moves, merge or deploy.

References inspected as actual footage (frame sheets, not titles): Daniel Bryan Yes Lock
https://media1.tenor.com/m/TcsXPXvzWhgAAAAC/daniel-bryan-yes-lock.gif (30 frames) and
https://media1.tenor.com/m/ORc_tl-W3VoAAAAC/daniel-bryan-yes-lock.gif (70 frames), plus the
assignment links (Tenor Yes Lock on AJ Styles; WWE Daniel Bryan shocks Roman Reigns).
Read: defender prone, near arm trapped between the attacker's legs, attacker lying on his side
across the defender's back/shoulder, both hands clasped across the face pulling the head back,
wrench is leaning back and arching, defender's free arm posts. No tap/surrender gesture in the
hit, held pose or wrench loop.

Changes from the main Draft (which already contained the #762 clasp/ground polish):
- Attacker no longer kneels upright beside the defender with a shin through the mat during
  thread/clasp/pull/relax/held. From prone he rolls onto his side (roll -28 to -52), near leg
  planted sole past the defender's shoulder, far leg extended instep-down along the mat,
  scissoring the trapped arm. Added `arm_scissor` (left thigh vs defender right upper arm) and
  `chest_weight` (chest vs defender upper back) support contacts, clasp to held.
- Wrench loop relax to held is now a visible lean-back arch (pitch 16 to 2, chest bend 4 to -10)
  with the clasp staying on the defender's head; release (open) rolls back up off the side.
- Turnover: defender hand targets raised with elbows up in roll_1/roll_2 so the forearms clear
  the mat while he is rolled prone (the #762 note had defender forearm about 14.7 cm through
  the floor and attacker calf about 25 cm through during threading; both are visibly gone in
  the after GIF/sheets, boot tips only at the mat line).

Evidence (actual source-quality Kojiro Sakamoto / Tane Whakatau, exact game poser
`filePlayback`, fixed game angle unless named, full bodies, floor plane):
- `before.gif` / `after.gif` — continuous interpolated 24 fps hit, Kojiro casting, 93 frames:
  entry to held, one relax-to-held wrench cycle, then release to clear.
- `reverse.gif` — same, Tane casting on Kojiro, 93 frames.
- `opposite.gif` — same hit from the opposite side, 93 frames.
- `miss.gif`, `miss-reverse.gif` — continuous 24 fps, 26 frames each cast.
- `blocked.gif`, `blocked-reverse.gif` — continuous 24 fps, 37 frames each cast.
- `hit-keys.png`, `miss-blocked-keys.png` — labelled key sheets.
- `phone.png` — thread/pull/held rendered at 390x844, full bodies in frame. This is poser
  evidence at phone size, not a legal in-game match; the move is Draft and hidden from matches.

Checks (no pnpm on this box; ran the same bundled scripts/binaries pnpm would run):
`move:check moves/undertow_crossface.json` ok. `move:strip undertow_crossface --reference all
medium medium` wrote the three reference SVGs (advisory only). `move:clips` advisory: 176 capsule
overlap intervals on 1.80 m reference rigs vs 157 on main — side-lying contact reads as more
capsule overlap; it is not a mesh test and the actual-model GIFs above are the visual proof.
Typecheck, lint, file-size and format check pass. Full vitest: 1077 passed, 2 failed, both
unrelated to this move (top_rope_shooting_star_press orientation; vercelSafety workflow text).
Hosted CI on the PR is the authority for the full suite.

Remaining imperfect/unverified: attacker head is partly behind his own shoulder in the held
pose from the game angle (clearer from opposite); capsule advisory count rose; no legal
390x844 in-game match, physical handset or hosted deployment tested while Draft. Josh owns
the visual decision; Dot owns integration, Ready promotion and release.

## Review-fix pass (Sol CHANGES at dcbdb76e)

Floor crossing and held-read fixes, same Draft/timings/rules, one move JSON:
- Attacker roll reduced (-36 clasp/relax, -40 pull/held) with hips raised, torso/head up and
  leaning back (pitch 12 relax to -6 held, chest bend 0 to -16, head nod -16 to -22): both heads
  and the attacker's neck/upper body now read from the game angle. Clasp hand offsets moved to
  the front of the receiver's face (forward 0.15, stacked right 0.09/-0.01) so both wrapped
  hands are legible across the face. Receiver hips raised and chest arched (bend -34, head
  nod -28 in pull/held) so shoulders lift off the mat in the wrench.
- Actual skinned-vertex minima measured at 12 Hz across all six outcome/cast combinations
  (exact GLBs, game poser, every second vertex): worst points are now blocked brace-to-clear
  boot -4.8 cm (Kojiro casting) / -6.5 cm (Tane), hit prone-to-thread thigh -2.9/-4.9 cm,
  miss escape-to-clear boot -2.6/-4.7 cm, receiver fingers about -2.4 cm prone. The reviewed
  roll2 knee/shin, thread boot and miss elbow crossings are gone from the sheets/GIFs; the
  remaining few-centimetre boot/finger dips during transitions are recorded, not claimed away.
  Lifts were applied only to offending supports: stepping/kneeling feet to toes-up targets,
  defender hips raised through collect/turnover, attacker hips raised thread/clasp/held/open.
- `move:check` ok again; `move:clips` advisory now 166 intervals (was 176, main 157);
  reference strip rewritten. All GIFs/sheets/phone frames re-rendered at the new head.

## Owner visual fix pass (Josh CHANGES at c0cfb672e)

Josh watched the GIFs: entry walk had straight knees and still arms, and the hold read as
applied to the chest. Fixes, same timings/rules/Draft:
- Entry (hit and blocked steps, miss reach): hips lowered to 0.78-0.86 with alternating
  planted support leg and swinging leg lifted with bent knee (foot up 0.4-0.44, knee up
  direction), trailing toe-off, chest twist alternating, and coordinated opposite arm swing
  (explicit hand targets forward/back each step) into the collect crouch.
- Hold placement: clasp hand offsets moved up/front on the receiver head (forward 0.18,
  up 0.14/0.08), attacker elbows out/up, receiver head turned up to the hands (nod -6,
  turn 24) so both wrapped hands sit visibly across the face/head from game and opposite
  angles, not on the chest. Arm trap, no-tap wrench loop and release unchanged.
- Re-measured skinned minima: entry walk no longer dips below -2 cm; remaining worst are the
  previously recorded transition dips (blocked boot -6.5 cm reverse cast, hit thigh -4.9 cm).
  `move:check` ok, `move:clips` advisory improved to 137 intervals, reference strip rewritten,
  all GIFs/sheets/phone re-rendered both casts.

## Direct-entry pass (owner + fresh Sol CHANGES at c69bdcb04)

Josh: no gratuitous walk, just drop onto the receiver; game approach handles distance.
Fresh Sol: entry marched through the grounded shin, turnover was a lower-back straddle,
trapped arm and joined face clasp did not read. Revision, same pose IDs/timings/rules/Draft:
- Legal start is now attacker standing in reach beside the grounded receiver; entry is a
  short drop: crouch/reach, grip the near wrist and upper arm by step_2, drop beside the
  shoulder into collect. No walking cycle, no teleport (continuous hips/feet).
- Attacker alignment moved shoulder-adjacent (hips forward 0.64-0.74 through collect/held,
  side-on roll) instead of pelvis/lower-back straddle; receiver near arm extended beside
  the head between the attacker's planted legs so the trap silhouette is legible; clasp
  stays joined across the face; release rolls away and stands beside the shoulder.
- Skinned minima re-measured: held/entry clear of the earlier crossings; remaining worst
  transition dips are prone-to-thread calf -6.1/-8.0 cm by cast and receiver fingers
  about -3 cm, recorded not claimed away. `move:check` ok; `move:clips` advisory 229
  (compact shoulder contact reads as more capsule overlap; not a mesh test); reference
  strip rewritten; all GIFs/sheets/phone re-rendered both casts plus opposite.
