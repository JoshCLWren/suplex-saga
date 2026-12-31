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
