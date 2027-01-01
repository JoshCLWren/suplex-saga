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
  descend together, defender upper back lands, attacker covers across his chest
  with legs kicked up then settling and a leg hook, then pushes up to kneeling.
- Miss (2.24 s, down/standing): defender sidesteps toward camera as the attacker
  flies past behind him with clear lateral separation, attacker lands chest-first
  on empty mat at 1.22 s (`empty_mat`, slam), recoils and finishes prone/down
  clutching his head.
- Blocked (2.02 s, standing/standing): defender braces both forearms and catches
  the flying chest at 0.88 s (`brace`, hit), attacker stalls, drops to his feet in
  front, is shoved off and both reset to guard.

Review repair (independent CHANGES on PR #879): hit rotation starts earlier and
the torso leads transverse across the defender's upper chest at impact (not
forehead/neck first); the cover settles across the chest rather than hips/thighs.
The miss defender sidesteps far enough toward camera that both bodies visibly
clear in game and opposite angles, and the attacker finishes prone/down to match
`attackerEnds: down`. The blocked catch/feet reset was preserved (only trivial
flight-key alignment). Key poses for all outcomes were inspected from game and
opposite angles before the full re-render.

Evidence: continuous actual-model GIFs (game poser, sourceQualityModels Kojiro
Sakamoto / Tane Whakatau) at 24 fps, full bodies and mat in frame: hit (59
frames), miss (55) and blocked (49) in both castings from the game angle, plus
hit/miss/blocked from the opposite angle. `hit-keys.png` is the real-model
key-pose strip from both angles.

Checks (no pnpm binary in this shell; bundled equivalents run):

- `move:check moves/flying_crossbody.json` ok.
- `move:clips` advisory: 112 capsule overlap intervals, mostly chest/forearm
  catch and cover contact. Advisory only, not a mesh test.
- Headless physical checker could not run in this shell: the shared
  node_modules lacks the `three-mesh-bvh` package the current checker imports.
  Unknown is not approval; visual key/GIF inspection above is the evidence.
- Focused vitest, typecheck, lint, file-size and format results: see PR receipt.

Residuals: legal in-game match proof and Josh visual decision still required
before Ready. Independent different-model re-review requested.
