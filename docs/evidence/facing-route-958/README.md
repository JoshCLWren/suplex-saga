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

## Ordinary career route, after shared #956 allowance

**Natural eligibility observation:** in a normal 1024×600 Kojiro/Preecha gym match (no state or RNG injection), a real 4-stamina Quick Jab landed 22 damage, decreasing Preecha from 141 to 119 HP. Kojiro had 73 tank, 34/38 turn stamina, momentum 27. Actual legal menu calculation exposed Circle behind, a real 3.578m route costing 8 stamina and a funded existing Ready German Suplex (22 STA/10 momentum). The route was initially buried in the UI pagination; this change prioritizes explicit position options and genuinely legal rear attacks. Near-rope/top/down scenarios in other normal bouts correctly withheld unavailable routes.

**Controlled actual UI replay:** the browser restored this exact already-observed legal board in a new normal gym match at the same viewport (same native models, coordinates, HP/stamina/momentum/allowance). No forced attack result. Clicked the visible ordinary Circle behind button, then the ordinary German Suplex button after it became legal.

- Real paid walk: 30 sampled frames over 1.168s, x300.421→519.132 via depth y360.61→339.72→360.61; target x415.472/y360.61/flipX true/upright remained invariant throughout all 30 samples. Every frame showed tank65/allowance26 after a single 8 STA debit (73→65 and 34→26). Same turn/exchange 1, no damage or free attack created by reposition.
- German Suplex was an actual natural hit after the ordinary menu click, not an injected result: 35 damage (119→84 HP), tank65→43, allowance26→4; target ended down and player standing. Normal same-turn menu returned with legal Stomp/End Turn, no second refill. Zero JS or HTTP errors. Actual test uses no new move files and no arbitrary action count.
- Phone run observed real same-turn chained jabs before a Chromium resource crash; the complete rear proof above is desktop, controlled and disclosed. This is not a claim of frame-perfect foot plants or skinned-mesh collision proof.

Focused combined facing/recovery/allowance/practice/post-match tests: 38 pass; typecheck with installed Node types, repo formatter/lint and size gate pass. Hosted full CI required before merge.
