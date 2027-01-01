# One conditioning drill between completed gym matches

Issue #825, Josh's selected design. Native GPT-6.2 Sol author. Base is the exact reviewed bandwidth/treatment aggregate #826. Nothing in this change alters an authored move, source model, opponent AI, combat rule, win/loss economics or XP rates. Existing Ring Drills still grant exactly +6 max stamina, +10 max HP (and refill to the new maxima), $16 cash, one training count, existing goal and save hooks. The old non-gym training path remains repeatable; only the first-gym path gets a limit.

The first/new or older captain's career may run one drill. `gymDrillAtMatch` is an optional saved count of player wins + losses at the last awarded drill. Actual player settlement increments the count; booking, rest, reload, simulated rival matches and stale clicks do not. If a player skips several matches, only one present-interval drill remains, not a stockpile. The existing authoritative result method rejects invalid gym captain, non-playing screen, and already-used interval before any state mutation. Legacy saves need no data rewrite; the normal complete gym save/restore already preserves the new optional field.

Before: actual previous Ring Drills result returned $16 again on second immediate invocation in the injured $0 audit career; it was also unreachable from the actual first-gym lobby. Six new focused state/render tests prove the owner constraint, old/new saved career, repeat/stale/direct guard, actual wins and losses replenishing exactly once, no banking, booking/rest not replenishing, no rival/battle-time awards, and unchanged non-gym behavior. Existing injury UI tests also pass. Full 1,137 tests / 204 suites, typecheck/lint/400-line guard/format and actual production CLI build pass.

## Actual phone proof
Exact runtime base is now merged main `aeb1953c05f51174aecd4d9d9cfb587bb78e776a`, identical tree `3e1bdd71c05dfc4486008721bb0215a67037f5b3` to #826. Actual 390×844 production CLI build and real source-quality Kojiro/Tane/Darius models. Browser instrumented only a read-only test-local state handle through the existing `exposePlaytestGame` helper to assert save marker/stat values; no state, damage, stamina, position, timer or outcome injections. Ordinary new career, visible drill click, actual page reload/Continue, ordinary booking/bell/ten legal enabled actions, normal game result/Leave Ring button, second visible drill click.

| Observation | Cash | Max HP | Max STA | Drill count | Last used at completed match | W/L | Action |
|---|---:|---:|---:|---:|---:|---|---|
| Fresh | 110 | 148 | 91 | 0 | absent | 0/0 | available |
| First drill | 126 | 158 | 97 | 1 | 0 | 0/0 | disabled |
| Reload + Continue | 126 | 158 | 97 | 1 | 0 | 0/0 | disabled |
| Ordinary match return | 94 | 158 | 97 | 1 | 0 | 0/1 | available |
| Second drill | 110 | 168 | 103 | 2 | 1 | 0/1 | disabled |

Actual normal ten actions included two pin attempts, rest and German Suplex alongside Body Slams. Tane naturally pinned Kojiro, existing $32 loss, no artificial defeat. Normal match completion alone reopened exactly one drill. No JS or HTTP errors. Software browser, not a physical phone. No live Vercel action by author. [Actual phone screen progression](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/gym-drills-825/drills-phone.jpg) · [Raw action/save/network receipt](actual-state.json).
