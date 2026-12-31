# Spinning Backfist #430 evidence

Authored empty Draft `moves/spinning_backfist.json`, rules preserved (strike, foe standing,
power 1.05). Kept Draft; no merge/deploy.

Reference studied before animating: Eddie Kingston uraken (spinning backfist) vs Lee Johnson,
https://tenor.com/view/eddie-kingston-uraken-spinning-backfist-finisher-lee-johnson-gif-18459131
(3.6 s clip, 10 fps). Observations from extracted frames: attacker steps in close, turns his
back fully to the defender while spotting over his shoulder, right arm extends horizontal at
jaw height as the turn completes (contact about 1.5-1.7 s into the clip), defender's head
snaps, he folds at the waist, staggers back and drops. This draft keeps the defender standing
and staggering instead of dropping, matching the existing low power/stamina rules.

Outcomes (all standing to standing, 1.70 s):
- Hit: step in, full 360 degree turn on a planted pivot foot with the free foot stepping
  around, back of right fist contacts defender jaw at 0.98 s (`impact`), follow-through,
  defender staggers back bent over clutching, recovers to guard.
- Miss: defender ducks and steps back under the fist at 0.98 s (whoosh), rises to guard.
- Blocked: defender raises both forearms beside his head, fist stops on the forearm guard
  at 0.98 s, both recover to guard.

Evidence: continuous actual-model GIFs (game poser, sourceQualityModels Kojiro Sakamoto /
Tane Whakatau) at 24 fps, 42 frames each: hit/miss/blocked in both castings from the game
angle, plus hit/miss/blocked from the opposite angle. `hit-keys.png` is a contact sheet of
the hit. Key poses were inspected from both angles before the full render; impact fist sits
on the jaw in game angle and the guard contact reads in blocked.

Checks (no pnpm binary in this shell; bundled equivalents run):
- `move:check moves/spinning_backfist.json` ok.
- `move:clips` advisory: 118 capsule overlap intervals, mostly the attacker's own arm
  capsules passing close through chest/belly capsules during the tucked turn; no
  attacker-into-defender overlap at hit impact. Advisory only, not a mesh test.
- `move:strip --reference all medium medium` ok; real-model strip hit ok.
- typecheck, lint, file-size, format check ok. Full vitest: 1176 passed, 3 failed;
  one identified failure is pre-existing in this checkout (vercelSafety expects
  `.github/workflows/deploy-production.yml`, absent locally), unrelated to this move.

Residuals: whip arm is partly occluded/tucked in the game angle at 0.84 s (clearer from
opposite); capsule self-overlap advisories during the turn; legal in-game match proof and
Josh visual decision still required before Ready. Independent different-model review requested.
