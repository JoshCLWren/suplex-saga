# Coach practice (#902), local actual-game verification

The first gym now offers a real coach-led practice match rather than a timing minigame. Practice uses existing current Ready moves, both actual source-quality wrestler models, normal prices and contact/impact playback, scoped deterministic gameplay rules and authored objectives. Only success grants the existing maximum conditioning reward (+14 XP and +6 stamina for the next settled career bout). The previous timing-only route is retired from first gym, while non-gym training remains unchanged. No career match payout, win/loss, ranking, injury, or manager effect is settled by practice.

## Actual phone 390 × 844 success (local current integration candidate)

- New ordinary Kojiro career → Practice With Coach → explicit Start Practice. Coach Tane. Both start 135 HP / 85 stamina. No gameplay RNG was injected; original tracked model and sheet files from Git, no substitutes.
- Normal UI actions: Quick Jab 4 stamina / 13 damage, coach returned 13; Knife-Edge Chop 5 / 15, coach returned 15; Body Kick 7 / 16, coach returned 16. Distinct-strike objective advanced to phase 2 only after three distinct actual landed strikes.
- Heavy Forearm 6 stamina / 16 damage completed phase 2, hero 91 HP / coach 75 HP. Real result +14 XP, +6 stamina next career bout. Cash stayed $110, W/L 0–0, XP changed 0→14, marker 0. Gym return disabled practice during the interval. Reload persisted cash, W/L, XP and marker exactly. No JS or HTTP errors.

## Actual desktop 1024 × 600 failure/retry (local current integration candidate)

- Same new career and match, 12 deliberate repeated Body Kicks via actual visible menu. Coach inflicted 44 actual damage, repeated strikes eventually missed due predictable move rules; only 1 of 3 required distinct moves completed. Exact 12-exchange timeout (not unconscious defeat).
- Result explicitly no reward, cash $110, W/L 0–0, XP 0, no spent marker. Return to gym offered identical challenge. Retry actual new scene at 135 HP / 85 stamina both sides, phase 1, progress 0, marker −1; Exit returned to gym (still available). Zero JS/HTTP errors.

Source checks: actual legal move executor/headless renderer-boundary tests cover all three scripted successes and three passive failures, deterministic gameplay RNG, actual Ready data, recovery/cost rules and once-per-interval reward/reload. PR3 focused source suite 67 tests, typecheck/lint/file-size pass. Actual screenshots were inspected locally and intentionally not tracked. The browser capture preceded only cosmetic coach-hint shortening/highlight and duplicate result-copy cleanup; no gameplay difference. Hosted CI/production deployment are separate and not asserted by this local receipt.
