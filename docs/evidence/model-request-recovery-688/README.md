# Failed 3D request recovery (#688)

Tested the candidate with exact runtime changes from approved release-candidate #760 (2ab66114) applied in a separate working directory. This PR's changes are disjoint from that release candidate and use unchanged source-quality assets. The 390×844 touch Chromium run used software WebGL, 120 ms latency and 1,000,000 bytes/s download, 250,000 bytes/s upload (same as #758).

The test deliberately aborted the first request for Tane's real GLB with a connection reset, observed a second request for the identical URL, then accepted the real bytes. No reload, altered booking, fallback model, or forced match state. Normal title → select Kojiro → book Tane → bell → Forearm Smash → returned to legal menu. The selected models' respective original payloads are 9,963,248 and 10,482,152 bytes. Zero requests for the Three CDN modules, zero unexpected failed responses, zero page errors. The sampled action screenshot is an early action frame, not proof of the impact geometry; the return screenshot shows damage and normal menu. This is emulation, not physical phone or a full match.

Comparison against the #758 no-failure capture under identical emulation:
| Metric | #758 | #760 + candidate with GLB abort |
| --- | ---: | ---: |
| Title transferred bytes | 3,532,284 | 3,482,205 |
| Title elapsed | 3,524 ms | 3,572 ms |
| First menu transferred bytes | 26,700,928 | 26,683,707 |
| First menu elapsed | 29,433 ms | 30,351 ms |
| Three CDN module network requests | 5 actual local mirror module requests | 0 |

The CDN requests in #758 were routed to exact installed packages in a local server for determinism; only Phaser uses that route in the candidate. This is not a claim that all hotel networks have these timings.

[First legal menu](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/model-request-recovery-688/first-menu.jpg) · [early Forearm Smash action](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/model-request-recovery-688/action-1.jpg) · [returned legal menu](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/model-request-recovery-688/returned-menu.jpg).

Focused 9 tests and typecheck against combined runtime/test sources passed. Unit tests cover a dropped request followed by success, a bounded persistent request failure followed by fresh success, failed texture retry, and pinned runtime without a window event.

## Editor staging follow-up

The old generated editor HTML extracted the Three loader script from game HTML. It is no longer needed because the editor entry uses the shared model library and therefore includes the same pinned Three runtime in its own esbuild output. Both local editor and static editor use the same page generator without game-HTML extraction. The static-stage integration test now asserts the editor bundle contains Three revision 170 and loaders, and no external Three or game-bundle script.

Real staged /editor/ browser smoke, 390×844: loaded the original wrestler clip library, selected Kojiro Sakamoto and Tane Whakatau from actual model roster, and opened Body Slam with both stage views and timeline visible. No Three CDN requests, no failed responses, no page errors. [Phone editor](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/model-request-recovery-688/editor-phone.jpg). Eleven focused tests, typecheck, touched lint and the production pnpm build passed (dependency verification disabled only because the isolated checkout uses an already installed dependency symlink).
