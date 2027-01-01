# Conservative production bundle minification (#688)

Exact runtime base: combined independently reviewed #821 `e68721d2e73a53bedaa257588fb7ba9875393aa0`; its merge to main `bcd256a9436aab49e00c5e7af7d3a3f107284279` has the exact same Git tree `c03e618c46c0aa6a687c73ebd549e8827ef5030f`. All 44 local non-evidence component paths verified byte-for-byte against combined GitHub blobs. Production source-only change sets esbuild `minifyWhitespace` and `minifySyntax` when not serving; identifier renaming stays disabled. No runtime source, roster, model, texture, audio, pose, move, editor, deployment config or caching change.

Actual `node scripts/build.mjs` outputs measured from the same workspace, Node/esbuild locked versions:

| Bytes | Before | After | Reduction |
|---|---:|---:|---:|
| Raw JS | 13,605,565 | 6,195,076 | 54.5% |
| gzip | 1,139,197 | 899,907 | 21.0% |
| Brotli | 735,677 | 663,550 | 9.8% |

Gzip/Brotli use Node zlib defaults; actual Vercel negotiation/compression may differ. Fresh Node processes' `new vm.Script(bundle)` compile-only (excluding file read/execution) milliseconds, three runs each: baseline 338.83/334.18/312.96 (median 334.18), candidate 289.00/214.12/184.16 (median 214.12). Indicative CPU observation, not measured handset parse time or guaranteed improvement.

## Actual production game, cold phone-sized sessions

Both cases run the uninstrumented actual CLI production bundle in a fresh Chromium SwiftShader 390×844 browser, network cache disabled, 120ms latency, 1,000,000 bytes/s down, 250,000 up. Loopback HTTP serves gzip JS and real unchanged source-quality assets; Phaser CDN request redirected to the same locked local Phaser, no simulation of game state. Seed 1 deterministic RNG for reproducibility; ordinary title/selector/gym/bell and legal enabled paging/menu clicks only.

| Cold observation | Before | After |
|---|---:|---:|
| Title ready | 3.720s | 3.329s |
| Title bytes requested | 3,522,166 | 3,282,876 |
| First match menu ready | 29.617s | 29.421s |
| Bytes requested by first menu | 26,589,142 | 26,349,852 |
| Browser cumulative ScriptDuration at title | 0.402s | 0.393s |
| Browser cumulative ScriptDuration at first menu | 1.778s | 1.882s |

One observation each; wall clock and browser metrics are noisy, and the two ~20.45MB exact source models dominate initial booking. No claim of material booking acceleration from the 239,290-byte gzip improvement. Both ready menus shown; no map assets/retired doll layers or new source model request. Actual Kojiro Sakamoto 9,963,248B and Tane Whakatau 10,482,152B loaded unchanged; Darius Mistry visible in the ring. After case continued through six ordinary legal Body Slam turns, actual native wrestlers visibly moving, natural Tane pin defeat, $28 lost and return to gym 0W/1L/$82. Both zero page errors and missing/HTTP failures. No physical iPhone, production network, or additional new move/geometry/visual quality approval claimed. Raw [before receipt](before-network.json), [after receipt](after-network.json), [actual screenshots](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/production-minify-688/phone-comparison.jpg).

Reproduce in an isolated checkout of current main plus this patch with installed dependencies and tracked actual source-quality assets: build the base CLI before patch, copy `dist/bundle.js` to `baseline-bundle.js`, apply the patch and rebuild; from checkout root run `CHROMIUM_PATH=/path/to/chromium node docs/evidence/production-minify-688/cold-proof.mjs before`, then `... after`. The short browser harness writes receipts/screenshots to the working directory. Never alter source models for this measurement. Development smoke at `PORT=19488 node scripts/build.mjs --serve` returned actual HTTP 200 with readable indented JS and inline sourceMappingURL; debug bundle 45,245,769 bytes deliberately remains unminified. Focused actual build CLI fixture checks compact synthesized expression, retained name, executable bundled move JSON, no source map or extra output files. Four focused startup tests, changed-file lint/format and file guard passed. Hosted full check and independent review required before release.

## Hosted playtest hook correction

The initial hosted full check passed unit/build, then career failed at `window.__g.scene` because the existing test-only `replace('window.game = {', ...)` no longer matched esbuild's compact `window.game={`. This did not reproduce in the uninstrumented ordinary game above; it broke the existing diagnostic harness. The shared test-only `tools/playtest/expose-game.mjs` now accepts whitespace variation, requires exactly one assignment, preserves comma-expression syntax and optionally exposes the same existing UI/state bindings. All 21 existing literal consumers migrated without changing their actual playtest paths/assertions. No globals or hooks added to production. Three new unit cases (readable, compact, absent/duplicate), actual baseline/candidate bundle syntax compile for each hook variant, all 21 consumer syntax checks and focused seven tests passed. Optional `CHROMIUM_PATH` lets the same career script run in local software Chromium; ordinary hosted Chrome config and the actual assertion suite remain unchanged. Legacy playtest scripts were syntax-checked, not each played end-to-end; hosted career must pass. Local career rerun receipt will be posted on the PR.
