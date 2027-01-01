# Earlier loading, bounded gym model memory and rival injury parity

Base main `744d2927f0ae24011338096bf53bde7a79a0a9d5`. Independently reviewed #830 `56edc2aeaa13704824595ffc05620807bd4700c8` (Sol receipt 8264169560), #834 `6279a3c387cf88268e596ea1256681cbf62b87b6` (Sol receipt 8264399439, stacked on #830) and #833 `11125cae1041be335c0cfd55530150f4f6015ad7` (Astra receipt 8264309137). All 32 non-Handoff component paths transferred at exact hashes, preserving the three intentional #834 successors of #830 (BattleScene, bookedModels, bookedGymPreload tests), no other overlap or changes to source. Additive Handoff and final aggregate proof. No assets or animation changes. No deployment by author.

## Actual combined 390×844 full match and warm rematch

Local fresh minified game with actual source-quality Kojiro/Tane, Darius, normal game UI (seeded standard RNG for repeatability, no forced battle states, outcomes, damage or animation speed), read-only state/network observations. Browser cache disabled to verify parsed-pair reuse; local transfer with source GLBs, not a physical phone or hotel network claim.

- Start career at $110, take one permitted existing drill ($126, gated until match settlement).
- Book ordinary Tane, model requests only selected Kojiro and Tane, bell and actual legal menu. No free flee action on any checked paged menu.
- Six ordinary legal Body Slam actions and initial/full natural gameplay; Tane wins by pin, $32 loss, normal gym return at 101.455s with $94, 0W/1L, next drill re-enabled.
- Same Tane immediately booked, first legal menu in 0.853s, legal Body Slam and actual rival response to normal menu at 119.205s total. Exactly two GLB requests throughout the entire page, warm rematch produced zero additional transfer. Second bout proof is one exchange, not a second completed settlement. Zero JS/HTTP errors.
- Deterministic real injury/AI regression is separately verified in #833 tests, not claimed as organic injury reproduction in this game.
- Lifetime controlled four-cast before/after, warm reuse and cold network proof persist separately in [lifetime evidence](../gym-model-lifetime-688/README.md) and [preload evidence](../booked-gym-preload-688/README.md). Evidence doesn't promise zero memory growth or physical-phone thresholds.

[Raw actual result](normal-match-rematch.json), [actual phone screenshot sequence](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/gym-loading-rib-parity-1231/actual-phone.jpg), [harness](phone-proof.mjs) (from source repository root, actual Chromium path via CHROMIUM_PATH, `node .../phone-proof.mjs after`, local production bundle via `node scripts/build.mjs`).

Full exact source validation: typecheck, lint, 400-line guard, 1,159 tests across 209 suites, production build all passed. Independent assembly review + hosted CI before release.
