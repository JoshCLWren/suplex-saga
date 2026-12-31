# Flying Crossbody #566 evidence

Authored empty Draft `moves/flying_crossbody.json`, rules preserved (running, foe
standing, stamina 16, momentum 5, power 1.25). Kept Draft; no merge/deploy.

Reference studied before animating: Spartan Sam Black running crossbody on Antonio,
Oct 20 2018, https://www.youtube.com/shorts/JaI6SuYle14 . Extracted frames: run-in
from about 15.0 s, launch about 15.5 s, airborne horizontal turn across the chest
with impact about 15.75 s, both descend together, defender upper back to mat about
16.25 s, attacker lies across his chest for the cover with legs kicked up then
settling, then pushes up to kneeling about 19 s while defender stays down. Also
using repo sheet `docs/moves/flying_crossbody.md`.

Outcomes:
- Hit (2.40 s, down/down): three running strides, two-foot gather, launch turning
  prone across the defender, chest-to-chest impact at 0.88 s (`impact`, hit), both
  descend together, defender upper back lands, attacker covers across his torso
  with legs kicked up then settling and a leg hook, then pushes up to kneeling.
- Miss (2.24 s, down/standing): defender sidesteps toward camera as the attacker
  flies past behind him, attacker lands chest-first on empty mat at 1.22 s
  (`empty_mat`, slam), recoils and kneels clutching his head.
- Blocked (2.02 s, standing/standing): defender braces both forearms and catches
  the flying chest at 0.88 s (`brace`, hit), attacker stalls, drops to his feet in
  front, is shoved off and both reset to guard.

Evidence: continuous actual-model GIFs (game poser, sourceQualityModels Kojiro
Sakamoto / Tane Whakatau) at 24 fps: hit, miss and blocked in both castings from
the game angle, plus hit/miss/blocked from the opposite angle. `hit-keys.png` is
the real-model key-pose strip. Key poses were inspected from both angles before
the full render.

Checks and residuals: see PR body. Legal in-game match proof and Josh visual
decision still required before Ready. Independent different-model review requested.

Checks (no pnpm binary in this shell; bundled equivalents run):
- `move:check moves/flying_crossbody.json` ok.
- `move:clips` advisory: 113 capsule overlap intervals (hit 54, miss 3, blocked 55),
  mostly chest/forearm catch and cover contact. Advisory only, not a mesh test.
- `move:strip --reference all medium medium` ok; real-model key stills both angles ok.
- typecheck, lint, file-size, format check ok. Focused vitest move suites:
  125 passed; `moveGameFiles` 15 passed / 1 failed, the pre-existing
  top_rope_shooting_star_press prone test timing out at 5 s in this shell
  (also seen on the Fisherman Buster run), unrelated to this move. CI is the authority.
