# Start the selected gym pair earlier and omit supermarket-only sheets (#688)

Source base `aeb1953c05f51174aecd4d9d9cfb587bb78e776a` (merged #826). This is a booking-path improvement, not a change to any actual model, source art, authored move, ring, camera, rule or compression config. The earlier #688 minify remains unchanged. The selected valid one-v-one first-gym match resolves the same two actual model IDs as the later battle units. `BattleScene.preload` starts their existing shared model promises alongside base assets; normal `modelSheet` still awaits them, with existing failure/retry and action-readiness gate unchanged. Rejected early entries use the existing cache eviction; the background call never represents readiness. No speculative unselected opponent/model/title prefetch. `clerk_mop` and `food` only in the existing supermarket brawl, which is the only path using them; retain Reaper for legitimate Supernatural fighters and preserve all other legacy paths.

## Actual source-quality network evidence

Public deployed Kojiro GLB HEAD audit with Accept-Encoding `gzip, br`: HTTP 200, Content-Type `model/gltf-binary`, Content-Encoding `br`, Cache-Control `public, max-age=31536000, immutable`. Existing Vercel static compression and year-long browser cache already work; no duplicate compressed outputs or new JS decompression. Local same actual source files raw Kojiro 9,963,248B and Tane 10,482,152B, each lossless Brotli q4 compressed for both runs to 6,502,727B and 6,587,295B (byte-exact decompressed originals). This approximates compression negotiation without claiming actual edge compressed byte count or changing source. No production download or deploy in this test.

Actual uninstrumented production CLI bundles in fresh cache-disabled Chromium software rendering, 390×844, loopback 120ms latency, 1,000,000B/s down and 250,000B/s up, actual pinned Phaser via local redirect. Seed1 random only, normal title/selector/gym/booking/bell, actual enabled legal button actions. Compare baseline/candidate **same compressed payloads and same source models**, no game state injection.

| Observation | Before | After |
|---|---:|---:|
| Title ready | 3.326s | 3.200s |
| Booking click returned | 4.394s | 4.208s |
| Kojiro GLB request after booking | 1,654ms | 68ms |
| Tane GLB request after booking | 1,664ms | 331ms |
| Booking to first legal menu | 17.861s | 16.852s |
| All bytes requested by first menu | 18,995,269 | 18,687,329 |
| Requests by first menu | 41 | 39 |
| Clerk/food requests | both | neither |

The actual pair requests start 1,586/1,333ms earlier; network and setup overlap, not a guaranteed timing speedup on other devices. Removed 308,758B dormant sheets, +818 gzip JS from the small new code, net 307,940B less. One sample each. Exactly one request per selected real full-source GLB, no unchosen model requests; both loaded before legal menu. Candidate continued through five genuine legal Body Slam actions, Tane natural pin defeat / $28 loss, normal gym return 0W/1L/$82. Visible source-quality wrestlers and Darius unchanged. Both zero JS/HTTP errors, no unused map/doll layers. This run predates separately reviewed drill/no-flee work and does not claim testing it. No physical phone or production deployment. [Exact before network receipt](before-network.json), [after receipt](after-network.json), [actual phone comparison](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/booked-gym-preload-688/phone-comparison.jpg).

Reproduce from isolated base+patch checkout with installed dependencies: build base via `node scripts/build.mjs`, copy `dist/bundle.js` to `baseline-bundle.js`; apply patch/rebuild and run `CHROMIUM_PATH=/path/to/chromium node docs/evidence/booked-gym-preload-688/cold-proof.mjs before`, then `... after`. Harness serves the same lossless compressed two GLBs at both runs; generated receipts/screenshots in checkout root. Existing unit tests confirm fighter readiness and retry; new seven focused tests cover actual ordinary chosen pair/reverse, both promises start before resolve, no other modes/invalid pair fetch, warm failure, actual shared promise coalescing and rejection eviction, supermarket-only sheet cells and texture reuse. 30 distinct focused tests across startup/source-quality/cache/native preparation/battle readiness and the new tests, type/lint/format/size/build green. Hosted whole check and independent review required; no merge/deploy by author.
