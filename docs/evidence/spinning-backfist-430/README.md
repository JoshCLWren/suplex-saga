# Spinning Backfist #430 evidence

Authored empty Draft `moves/spinning_backfist.json`, rules preserved (strike, foe
standing, power 1.05). Kept Draft; no merge/deploy.

Reference studied before animating: Eddie Kingston uraken (spinning backfist) vs
Lee Johnson,
https://tenor.com/view/eddie-kingston-uraken-spinning-backfist-finisher-lee-johnson-gif-18459131
(3.6 s clip, 10 fps). Observations from extracted frames: attacker steps in close,
turns his back fully to the defender while spotting over his shoulder, right arm
extends horizontal at jaw height as the turn completes (contact about 1.5-1.7 s
into the clip), defender's head snaps, he folds at the waist, staggers back and
drops. This draft keeps the defender standing and staggering instead of dropping,
matching the existing low power/stamina rules.

Outcomes (all standing to standing, 1.70 s):

- Hit: step in, full 360 degree turn on a planted pivot foot with the free foot
  stepping around, wide horizontal right-arm sweep, back of fist contacts defender
  jaw at 0.98 s (`impact`), brief contact then recoil/follow-through past the jaw,
  defender staggers back bent over clutching, recovers to guard.
- Miss: defender ducks and steps back under the fist at 0.98 s (whoosh), rises to
  guard.
- Blocked: defender raises both forearms beside his head, fist stops on the
  forearm guard at 0.98 s, rebounds, both recover to guard.

Review repair (independent CHANGES on PR #849): every GIF now shows both complete
bodies including boots and mat in all outcomes, both castings and opposite angle.
The whipping arm travels on a wide jaw-height arc (new `sweep` key at 0.91 s)
instead of staying tucked behind the torso; the supporting left arm stays folded
on the attacker's own chest through the turn (body target, no torso/back
crossing); new `recoil` key at 1.05 s separates brief fist contact from
follow-through so it does not read as a sustained neck shove. Duck and guard
preserved.

Evidence: continuous actual-model GIFs (game poser, sourceQualityModels Kojiro
Sakamoto / Tane Whakatau) at 24 fps, 42 frames each: hit/miss/blocked in both
castings from the game angle, plus hit/miss/blocked from the opposite angle.
`hit-keys.png` shows hit keys from game and opposite angles. Key poses were
inspected from both angles before the full render.

Checks (no pnpm binary in this shell; bundled equivalents run):

- `move:check moves/spinning_backfist.json` ok.
- Headless physical checker could not run in this shell: the shared
  node_modules lacks the `three-mesh-bvh` package the current checker imports.
  Unknown is not approval; visual key/GIF inspection is the evidence.
- `move:clips` advisory: 62 capsule overlap intervals (down from 118), mostly
  self-capsules during the turn and leg crossing; advisory only.
- Focused vitest, typecheck, lint, file-size and format results: see PR receipt.

Residuals: legal in-game match proof and Josh visual decision still required
before Ready. Independent different-model re-review requested.
