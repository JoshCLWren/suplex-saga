# Expand the playable first gym: five verified additional fighters (#605)

Native GPT-6.2 Sol author. Exact source checkpoint `4a150ea4fcc6f9222c9c74dfd4741394114d2958` on main base `5ed09645066efab453b8f4c360ab27df009c88d5`: only five role flags `candidate` → `bookable` and updated existing first-gym test. Source-quality models, portraits, cached poses, all game mechanics and starter selection unchanged. All 15 shipped asset blobs and SHA256 verified against exact base; no downloads or added deployment data in this PR.

## Actual readiness (390×844 Chromium phone emulation, normal game routes)
All five source-quality fighters booked by name in the ordinary gym with Kojiro Sakamoto, using a new browser context, cold 1MiB/s download and 120ms latency, fixed ordinary random seed 12, and same context normal-bandwidth fresh-page revisit. Visible preparing-fighters status gates the bell/start until actual model readiness; sampled title had zero GLB downloads. Each cold session performed a legal Quick Jabs, reduced opponent HP and played the actual native source-model animation(s), then returned to ordinary legal menu. No forced hit/health/state, no HTTP or JS errors, 356 sampled live native frames, max shared scale difference <1e-12 screen pixels/m. Timing includes normal bell/intro; slow hardware/software rendering contributes too. Local production-style HTTP stage, not Vercel or physical handset.

| New opponent | Cold to playable menu | Normal revisit | Native frames | Actual HP change |
|---|---:|---:|---:|---:|
| Gareth Pembridge | 36.687s | 13.205s | 60 | 116→99 |
| Somsak Phumiphat | 32.392s | 10.571s | 57 | 133→115 |
| Kerem Ozturk | 34.343s | 11.241s | 85 | 144→115 |
| Preecha Rattanakul | 33.466s | 11.901s | 58 | 141→117 |
| Haoran Deng | 38.337s | 9.786s | 96 | 129→121 |

[Actual five fighters ready and in action](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/roster-ready-605/actual-five-ready-and-action.jpg) · [Loading and normal revisit](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/roster-ready-605/actual-five-loading-and-normal.jpg) · [raw timing, requests and state](actual-readiness.json) · [verified original asset identities](verified-assets.json).

Cold loaded pair assets take time at 1MiB/s; gate visible ~21–24s, intro/menu remainder. Similar range to previous verified Donato (36.7s) and Darnell (25s); no invisible or unready attacks. Across a fresh-page revisit, portraits and cached pose sheets were actual browser cache hits, but both GLBs re-fetched in this ephemeral browser despite immutable response headers. No cross-page GLB cache or physical phone performance claim.

## Existing careers
The existing four-row save extension test asserts all prior slot identities, player, stats, rival records, wins/losses and cash preserved, and idempotent reloading. 10 active model IDs (two eligible starters, eight other models) means nine opponent bookings for either starter; all eleven source-quality gym pool identities remain available to the editor and career state, while Esteban's previous slow-cold-load candidate role remains deferred. Niran's original full-quality file remains outside live assets (prior connector transport limit); no quality downgrade. Existing Donato and Darnell stay bookable.

## Complete ordinary match and same-session rematch
With the final exact role flags at normal local bandwidth, the newly enabled Haoran Deng was booked by Kojiro through the normal title, gym and bell. 16 ordinary player turns (no game-state injections) included strikes, lifting slams, downed attacks and the final pin count. Haoran naturally pinned Kojiro and the game returned to gym at 0W/1L, $82 after the $28 loss; all nine eligible opponents still present. 937 actual sampled native frames, zero projected ring-outside pixels, zero shared-scale discrepancies above 1e-12, zero page/HTTP errors. A same-session repeat booking of Haoran reached the next regular legal move menu in 8.131s, with **zero new GLB requests** in actual HTTP server log. This is the cache behavior of a continuing gameplay session rather than the separate fresh-page revisit above. [Actual match/result/rematch montage](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/roster-ready-605/actual-organic-match-and-rematch.jpg) · [raw match and cache receipt](actual-full-match.json).
