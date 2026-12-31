# Native portrait move screen-fit (#596)

On exact combined candidate #779 (796b122c), the independent seeded ordinary 390×844 match showed Snap Suplex defender cut off at the left during landing ([review receipt](https://github.com/JoshCLWren/suplex-saga/pull/779#issuecomment-8258727307)). This was a real active-pair crop, not a pin, and the authored pose itself is unchanged.

We replayed the same seed 4, actual Kojiro/Tane, ordinary title→new game→gym booking→Forearm Smash→Snap Suplex. An observation-only hook captured the source pair canvas and game canvas at the exact named 1300ms key from Phaser's post-render event; it did not set time, HP, positions, input or outcome. Before and after key, both actual roster models, origin 225.58989px, direction +1, and metre 104.98299px/m were identical. The existing Three canvas itself clipped Tane's feet (left edge), while the full phone frame clipped most of Tane. The post-fix source shows his complete feet; the game frame shows both full bodies and Darius. The authored landing puts his feet beyond the post (not beyond screen); no trajectory, rules, or geometry changes have been made. At 700ms lift, normal zoom remains 1.

| Exact Snap key | Before | After |
| --- | ---: | ---: |
| Clip timestamp | 1300ms | 1300ms |
| Three orthographic center | 0m | −0.312858m |
| Pair sprite x | 225.58989px | 192.74508px (exact center-shift compensation) |
| Stage zoom | 1 | 0.533703 |
| World origin/scale | 225.58989 / 104.98299 | unchanged |
| Padded projected bounds | not tracked | −3.562858m to +0.294222m |

The authored projected body capsule bounds (actual posed joints, cached measured body thickness and hair/gear margin) extend outside the old canvas half-width 3.25m. The per-frame orthographic shift is compensated in sprite placement so world positions stay unchanged. A monotonically accumulated horizontal world envelope and existing StageCamera.fitX widen the active shot immediately as needed, without jitter from shrinking bounds. This change applies only to the existing genuine portrait ring singles scope, not idle, landscape, tag, floor or area brawl. The older #775 has identical Snap JSON, pairRenderer and modelMove Git blobs; its same seed4 wall-time sample showed an uncropped earlier lift, not the same key. The local intrinsic crop was therefore latent independently of the newer larger idle placement; no claim of an exact #775 viewport frame comparison.

Evidence: [before full game canvas](before-1300.jpg), [after game canvas at same key](after-1300.jpg), [before pair source](before-pair-1300.png), [after pair source](after-pair-1300.png), [after normal-size 700ms lift](after-lift-700.jpg), [unchanged larger idle/menu](after-idle.jpg). The game canvas capture omits HTML HUD by design; the idle and controlled pin are full browser screenshots.

Candidate seed4 ordinary match completed 5 turns (Forearm, Snap, Camel Clutch, wrench, Camel Clutch), natural submission victory, returned gym, no page/HTTP/request failures. Separate actual ordinary Body Slam action followed by controlled center downed-target fixture exercised counted pin through the normal action; [ONE! TWO! screenshot](after-pin.jpg) shows both bodies/ref fully in frame. A distinct Body Slam lift key was not captured, so do not claim that geometry checked. The controlled pin is not a second natural match. All actual tests are 390×844 Chromium touch/SwiftShader, not physical hardware or all-roster validation.

61 focused tests across native camera fit, pin viewport, phone composition, feet-on-mat, native hold ownership/release, wrench, graphics recovery and exact impact behavior; typecheck, touched lint, file-size guard and production build passed. No assets or move JSONs changed.
