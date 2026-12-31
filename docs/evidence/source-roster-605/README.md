# Source-quality curated roster checkpoint (#605)

Josh asked for additional grounded male fighters from the OpenGame catalogue, approved these eight, and separately requested a mixed-gender NPC shortlist. No role is inferred from a named character in the game; the catalogue's role tags are suggestions. This change does not alter management/fan/police/shop mechanics, starter choices, authored moves, source models already in the game, or Vercel configuration.

[Actual shared neutral poser render of all eight](actual-new-roster-idle.jpg) — not supplier thumbnails. [Source receipt](acquisition.json) records exact OpenGame model-only URLs, sizes, SHA-256, adapted hashes and BIN equality. All eight full-native GLBs have 52 aliased rig bones and all embedded textures/geometry/skins/materials unchanged from the original. The existing tools/roster/preserve.py applied only the +90° Y orientation and required rig aliases. The unmodified [OpenGame licence](https://raw.githubusercontent.com/opengamehq/game-character-database/main/LICENSE.md) permits game usage. [Render results](render-results.json) report actual model loads (each requested only one source GLB, no HTTP/console errors) and real portrait/30-frame 2048×2464 lossless support-cache production, using the game's neutral poser and tools/roster/faces.entry.ts generator.

**Seven shipped source-quality fighter assets; two actual new bookings enabled now:**

| Fighter | Gym role | Cold playable menu (local simulated Wi-Fi, 1 MiB/s download, 120 ms added latency) | Scope |
| --- | --- | --- | --- |
| Donato Trevino | Bookable | 36.700s | Normal 390×844 game: selected Kojiro, booked Donato, clicked bell, nine legal menu choices, natural pin defeat, returned to gym; zero HTTP/JS errors. |
| Darnell Broadus | Bookable | 24.998s | Same 390×844 path, legal Quick Jab exchange, 20 damage, returned to player menu, zero HTTP/JS errors. |
| Gareth Pembridge | Candidate | Pending | Exact full source decode, pose/render, generated sheet and portrait passed. |
| Somsak Phumiphat | Candidate | Pending | Same. |
| Kerem Ozturk | Candidate | Pending | Same. |
| Preecha Rattanakul | Candidate | Pending | Same. |
| Haoran Deng | Candidate | Pending | Same. |

[Measured game state and HTTP requests](readiness-checkpoint.json) with [Donato standing](Donato-Trevino-ready.jpg), [Donato action](Donato-Trevino-action.jpg), [Darnell standing](Darnell-Broadus-ready.jpg) and [Darnell action](Darnell-Broadus-action.jpg). The actual browser fixture includes the separately reviewed physical-height calibration at #787; this PR contains none of its changes. Bell intro was 1.6–1.8s and is explicitly **not** full readiness; timings stop at the actual legal player action menu after source model/sheet loading. No source-quality asset requested at title, only tiny portraits at gym; after choosing opponent, browser fetches only that bout's two individually addressed GLBs, their pose sheets and Darius ref sheet. Under deliberately throttled local transport, 25–37s still merits future loading optimisation and progress visibility, not smaller replacement models. Actual hotel/physical-phone and cached rematch timings remain unverified. Five candidate cold checks paused for urgent phone height/rotate release acceptance; no aesthetic exclusions. No automated promotion.

**Niran Chaisiri is a deferred approved candidate**. Full source (12,796,564 bytes) downloaded, adapted/rigged, and actual generated cache/portrait passed. Exact binary GitHub connector upload failed HTTP 400 because base64 exceeds the 16 MiB request limit; seven other asset sets stored with exact Git blob hashes. Lossless gzip 7,951,127 bytes is possible but there is no existing build decompression path, and this checkpoint does not change runtime/staging protocol or downscale the asset. [Local source receipt/identity](deferred-fighter.json); [actual portrait](niran-chaisiri.cfbf2623.webp) and [actual support sheet](niran-chaisiri.cfbf2623.gym-4a8f94d0.png) are evidence only, not deployment assets. Niran is NOT in the game manifest, ready roster, or editor until the exact full model can be shipped. His reserved portrait cell is retained for later. His local checkout remains byte-exact.

The first gym now takes role flags directly from the existing source asset manifest (starter, bookable, candidate); only measured bookable fighters are listed for normal single bouts. Starter picks remain Kojiro/Tane. Existing four-row gym saves can append the new seven identities in unused template slots while retaining original hero, identities, stats, injuries, cash, wins/losses and rival stable state; repeated hydration is idempotent. Original packed indices are unchanged; existing packed Gareth/Haoran now resolve to full-quality lazy overrides. Esteban remains held from bookings (prior 45–62s readiness). Full-quality game asset footprint of the shipped seven is about 74 MB GLBs, not an initial transfer. Independent model review + hosted CI pending.

[Separate NPC shortlist, actual catalogue previews](ranked-npc-candidates.jpg) and [role-tagged source metadata](npc-candidates.json) — not imported models or implemented mechanics; Darius remains referee.

Model: gpt-6.2-sol
