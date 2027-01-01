# One physical model height through a match (#617)

## Reproduction and root cause

Josh saw the same wrestler get shorter when changing player/rival casting and live move playback. The actual source skinned bind heights, measured by deforming the full source mesh and reading world vertices, are Kojiro Sakamoto **1.80136 m**, Tane Whakatau **1.79938 m**. The shared neutral ready poser makes their actual idle heights **1.77337 m / 1.77432 m**; both committed idle cache alpha envelopes are exactly 177 pixels at the same 184 pixels per 1.85 m atlas projection. Source models already contain their own physical dimensions. OpenGame's [primary README](https://github.com/opengamehq/game-character-database) describes standardized model height; actual loaded geometry remains authoritative, including model accessories and small differences.

The previous support placement multiplied each model sprite by the randomly cast wrestler template's legacy `heightScale` (1.04 player / 1.14 rival in this first gym), despite the actual proportions already in its sheet. The live native pair had one average scale and did not apply either template multiplier. Swapping the models changed the same man's support-image size; the live pair then changed it again. This is not a head/foot pose or camera angle issue.

The correction uses a single metre calibration in all three projections: support sheet 184 px/1.85m (or half sheet), native canvas 128 px/m, referee sheet 159 px/m. One common reference unit is computed from existing width/height/whole-stage headroom budgets across both active teams. The entire renderable support-frame height fits the common headroom; the actual mesh is never rescaled per identity. Native playback uses that same stage reference unit. No saved stats, template values, model files, cached art, move file, rig geometry, camera zoom or ring dimensions change. Legacy non-model staging is unchanged. No new size taxonomy or named exceptions.

## Actual 390×844 before / after (same camera zoom 1.0 for every measurement)

[Both role castings, actual full game screenshots](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/model-height-continuity-617/standing-both-castings.jpg). [Renderer transition stage crops](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/model-height-continuity-617/renderer-transitions.jpg) show standing support, exact first displayed live pair canvas (without HTML overlay), and settled support. [Numeric observations](measurements.json) were recorded from exact main 69f7fad8 and the isolated candidate using normal title → character selection → gym booking → bell → Quick Jab in four fresh browser contexts. No stance, HP, camera or game outcome injection. Each Quick Jab hit 21 damage. Zero failed HTTP requests or page errors.

| Version / player | Standing visible alpha px (left/right) | Native first key actual skinned height m (left/right) | Native stage px/m | Settled visible alpha px (left/right) | Darius standing visible px |
| --- | --- | --- | --- | --- | --- |
| Before / Kojiro | 189.56 / 207.79 | 1.68663 / 1.70108 | 111.640 | 189.56 / 207.79 | 200.34 |
| Before / Tane | 189.56 / 207.79 | 1.69762 / 1.58203 | 111.640 | 190.63 / 207.79 | 200.34 |
| After / Kojiro | 182.27 / 182.27 | 1.68663 / 1.70108 | 102.422 | 184.33 / 182.27 | 185.52 |
| After / Tane | 182.27 / 182.27 | 1.69762 / 1.58203 | 102.422 | 183.30 / 182.27 | 185.52 |

Before: individual support metre values 106.519 and 116.762 px/m, live pair 111.640, referee 110.60. After: support, pair and referee all **102.422 px/m**, regardless of casting. Native key0 posed heights are exactly unchanged for each role between runs. The first displayed native frame is around 16.64 ms; actual posed knee/torso shapes naturally vary between idle, authored live and recovery. That is not a scale change. The 182px idle result follows the existing ring-height budget (462.15×.41=189.48 nominal reference px), not a new art reduction; the old 199px average included arbitrary body multipliers. Darius remains at the rear mat level with the same physical scale, not artificially tall.

The actual unrelated packed model **Brokk Halver** (not an approved first-gym character) was also decoded by the game's actual model loader: 49,225 skinned vertices measured **1.98853 m bind / 1.95612 m ready idle**. At the same stage scale this taller model remains ~200.35 px idle, compared with ~181.7 px physical idle silhouette for the 1.774m source fighters. This was a real decoded model/posed-vertex measurement, not an ordinary first-gym match or a visual acceptance of that model. Synthetic tests additionally verify 1.55 m vs 2.15 m geometry, half/full support texture resolution and role swaps without applying second size multipliers.

Checks: 38 focused tests, full `pnpm check` 1,048 tests / 187 suites, build passed. Physical phone hardware and the final combined release match are separate. Independent model review required; no merge/deploy by author.

Model: gpt-6.2-astra
