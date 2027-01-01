# Sanctioned first-gym bout must settle normally

Issue #828 (coherence #8). Native GPT-6.2 Sol author. Exact main base `aeb1953c05f51174aecd4d9d9cfb587bb78e776a`.

Every ordinary first-gym singles uses `buildMatchAgainstWrestler`, a reused encounter builder whose ID starts with `roving_`. On the previous actual phone game, the enabled "Run away / Ends the fight" action is visible despite deliberate sanctioned booking. Actual constructed Kojiro/Tane match, real menu and real action dispatch reproduced the issue deterministically: `roving_troy_1798746646721`, format 1v1, `vs Tane Whakatau`, enabled flee entry, actual return-to-gym callback called with $110 and 0W/0L unchanged. It never invokes match settlement; the regression test failed expected no return. This is not an allegation that a technical loading abort should financially penalize someone.

Narrow correction: first-gym career context refuses that incidental-fight action in the shared `canFleeMatch` predicate; the real `flee` action uses the same guard. Existing fresh menu revalidation already rejects stale choices before action/phase mutation. Tests construct an actual ordinary gym booking and check real menu retains legal Quick Jab, no flee, stale dispatch and direct action both no snapshot, return, timer or save mutation. Actual legacy non-gym roving booking and street match still offer/execute existing free escape; protected championship/gauntlet still refuse. No finish/economy/forfeit/technical loading return path changes. A player-facing sanctioned forfeit is explicitly outside this patch.

Full typecheck/lint/400-line guard, 1,134 tests / 204 suites (3 focused new regressions), format and actual production CLI build pass.

## Actual phone-sized evidence
Actual minified CLI bundle, source-quality Kojiro/Tane/Darius at 390×844, uninstrumented game with ordinary new career, visible booking, bell, enabled action and result controls. Seed for reproducibility only, no combat or state injection. Before screenshot is the exact current aggregate #826 first menu; after screenshot is this exact change. First action menu offers all normal legal choices without Run away; tested every paged enabled list for absent flee throughout the match.

Nine ordinary legal actions (eight Body Slams plus one rest) naturally ended Tane pin victory/Kojiro defeat, existing $28 loss from $110, normal gym return 0W/1L/$82. Zero JS/HTTP errors, both original source GLB bytes unchanged, no new source/pose assets. [Actual before/after and settled result](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/gym-sanctioned-828/sanctioned-phone.jpg) · [Raw action/network receipt](normal-match.json). Software browser, not a physical phone. No live deployment.
