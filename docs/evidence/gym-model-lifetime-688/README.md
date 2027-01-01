# Retire inactive first-gym model resources (#688)

Native Astra source checkpoint `6f254baa2e5b636738b33e8971f2a84bf2905e18`, stacked on the independently reviewed cold-load #830 `56edc2aeaa13704824595ffc05620807bd4700c8`. The local source/build/full normal game test also overlays the exact already-merged #831 drill and sanctioned-settlement source on main `744d2927f0ae24011338096bf53bde7a79a0a9d5`. No asset or move blob changes, no deployment. A separate integration review/hosted CI is required.

## Controlled actual-render memory comparison

Same local 390×844 Chromium software-WebGL page: fixed source-quality Kojiro, opponents Tane, Donato, Darnell, then revisit Tane. The controlled fixture uses real Phaser scene startup/shutdown, `ensureWrestlerTexture`, normal gym readiness, authentic authored Body Slam `pairScene.draw/dispose` at first/final samples, and the same shutdown cancellation function as the game. It bypasses ordinary booking/settlement mechanics; the separate actual UI match below covers those. Read-only counters expose exact parsed cache and Three renderer info; forced GC before CDP heap and process proportional set size (PSS) snapshots. Before snapshot's mutable renderer info is only reliable after scene disposal; table uses only post-shutdown counters. Browser's software GPU process is not physical mobile dedicated VRAM.

| Post-shutdown, in order | Before | After |
|---|---|---|
| Parsed model roots | 2, 3, 4, 4 | 2, 2, 2, 2 |
| Three geometry objects | 2, 3, 4, 4 | 2, 2, 2, 2 |
| Three texture objects | 6, 9, 12, 12 | 6, 6, 6, 6 |
| Phaser 2048×2464 model sheets | 2, 3, 4, 4 | 2, 2, 2, 2 |
| Renderer PSS MiB | 442, 604, 764, 762 | 433, 473, 508, 540 |
| GPU process PSS MiB | 458, 625, 793, 794 | 448, 456, 458, 452 |
| JS backing storage MiB | 62, 89, 117, 117 | 62, 62, 63, 62 |
| Nonzero rendered alpha pixels | 18665, 18884, 16177, 18665 | identical four samples |

GPU/native object growth is bounded for these four casts. Renderer PSS still grows more slowly with switched opponents; allocator/image/network/Phaser pool residual is not separately measured. No mobile OOM threshold claim. Prior source audit established shared model geometry/material/texture across clone skeletons and model texture image sizes from actual GLB headers. The new model lease retains resources until every actual pair/sheet clone consumer is released, retires only previous valid gym opponent roots, deduplicates exclusive GPU/image resources across retained roots, and cancels/removes only inactive gym atlas entries at the next valid booking. Other cache paths and full-detail assets unchanged. The last chosen pair stays parsed in the gym; a previously evicted opponent may require a new network transfer/parse (the Tane revisit did issue a fifth GLB server request in this ephemeral browser despite an immutable cache header). No extra raw duplicate cache or promise of historical offline reuse. The immediate same-opponent game rematch below issues zero new model requests.

Raw [before](controlled-before.json) and [after](controlled-after.json), exact local metric harness [before](probe-before.mjs) and [after](probe-after.mjs) (run from respective source repository root with local Chromium executable at `/tmp/chromium`; fixture instruments read-only counters, not production). Both completed with no errors; actual rendered nonzero alpha preserved. Per-game true GPU driver memory and device pressure remain platform-dependent.

## Actual ordinary game and warm same-pair rematch

Uninstrumented minified CLI game: fresh 390×844 ordinary career and first drill, Kojiro books Tane; both exact source GLBs requested once and bell gates on actual ready models. Two legal Body Slams and Pin yielded natural victory, $120/+80 XP, level 2, 1W/0L, total $246 and normal gym return at 34.905 s. Same page and same Tane booked again, first legal menu in 0.845 s; another ordinary Body Slam and rival response returned to legal menu by 52.434 s total. Exactly two GLB requests across both matches and next action (cache disabled for strict check), no JS/HTTP errors. This is local software-browser timing, not physical phone/network throughput. Second bout is one real exchange, not a second complete result. [Raw actual receipt](normal-match-rematch.json) · [Actual screenshots](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/gym-model-lifetime-688/normal-phone.jpg).

Validation: 20 focused across six suites including real pinned Three shared resource/bitmap ownership, pending/rejection/re-selection handling, same-pair reuse, stale sheet publication cancellation and original retry. Full current overlay 1,153 tests / 208 suites passed, typecheck/lint/400-line guard/format/build green. Hosted CI and independent review before production.
