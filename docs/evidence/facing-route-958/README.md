# Turned opponent: legal coach approach (#958)

The prior native desktop practice replay failed repeated Body Kick attempts, leaving the attacker in a TURNED endpoint. The standing-only coach had no ordinary legal strike and rested. Do not silently flip or teleport either wrestler.

The narrow real-model replay on a local current source build (1024×600, Kojiro versus Tane, ordinary Practice with coach → Start practice → five normal Body Kick actions, no RNG/state injection) now reached a fifth failed Body Kick, then the coach circled around the opponent and landed Quick Jab:

- Repeated move was correctly read and failed. Earlier exchange still rested when no usable route existed.
- Coach paid exactly 8 stamina, 85→77. Target root stayed x401.0807/y360.61, flipX true, TURNED. Actual actor route sampled x557.16→303.12 via depth y339.72 and back toward the target depth; no target flip or relocation during travel.
- Ordinary legal Quick Jab cost 4 stamina (77→73), landed 13 damage (Kojiro 91→78); the actual player menu resumed.
- Exit to gym remained retryable; zero HTTP/JS errors.
- This observed sequence was coach-side, not a claimed full ordinary match or player-side route proof.

The practice player can now also select Circle to front only when a real route and funded ordinary follow-up exist, paying the physical travel cost but preserving the coached exchange. The regular career menu/rear approach awaits shared turn-stamina integration (#956); no independent allowance or fixed action-count introduced here.

Focused 23 tests (facingRoute/practiceScene/practiceRules), typecheck with installed Node type definitions and file size gate passed locally. Analytic route planning checks world bounds, clearance, front/rear legality, rotation reprojection, one debit, no-room/insufficient stamina/interruption and availability after route cost. Route clearance is a conservative root-path check, not a claim of continuous skinned-mesh collision proof. Source-only player-menu coverage; inspect actual player option when encountered during real practice.
