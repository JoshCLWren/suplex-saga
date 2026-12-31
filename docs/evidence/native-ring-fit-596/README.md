# Ordinary native move staging inside the actual ring (#596)

Observed owner defect: legs/bodies sometimes went through the side ropes. This is **placement**, not a new animation or a ring texture edit. The real ring currently has a rectangular 5.00 m × 4.14 m rope span, 5.22 × 4.34 m deck and a nominal 4 m playable rectangle. A real [WWE construction reference](https://www.wwe.com/classics/deconstructing-the-wwe-ring) describes a 20 ft square ring; [the ring manufacturer](https://www.monsterringsandcages.com/products/pro-wrestling-ring-style-1) describes 18 ft as a typical independent size. Future ring geometry should be square (e.g., 20 ft deck with ~18 ft inside) with a consistent projection, giving the large throws more room. Preserve approved materials. This patch deliberately does not alter the art/dimensions or athlete metre.

## Reproduction and correction

Ordinary 390×844 gym receipt: actual backdrop 616.2 × 462.15 px, top-left (−113.1,143.85), normal standing floor at 540.47024 px. At that floor the actual Three ring projection gives side rope x −50.869..440.869, 491.739 px / 102.422 actual athlete px/m = 4.801 m. The old gameplay rectangle is viewport-clamped to 8..382 (3.65 athlete metres), and old placement uses a fixed .9 m origin inset without considering the move, so a 4.6 m Snap Suplex or new Lariat can cross the actual side rope even with camera cropping repaired.

Use the existing actual selected-model capsule envelopes, deterministic whole-outcome 30Hz + named-key sweep, and actual ring floor projection. Compute one safe fixed origin before approach, mirroring the entire interval for the other direction; select nearest floor line with room for projected depth if needed, and walk/reposition into it visibly. No per-frame recentering of world bodies, no athlete shrink, no edit to approved move JSON. Sampled body capsule margins include additional 4cm; this is a projected soft-envelope staging guard, not a new full rigid-body rope collision simulation. The near/far depth bound uses the rotated authored pair in the same metric calibration as the ring floor. Genuine ring/corner-anchored clips, top rope/dives and non-ring or separately scripted special/weapon actions keep their existing path. Once the action starts, reflow preserves the clock and re-fits to the new projection where possible; a physically impossible extreme in-flight resizing case remains beyond the existing 2.5D renderer's physical guarantees.

## Actual game evidence

Normal title, Kojiro selection, Tane booking, bell and actual OpenGame models + Darius referee. Controlled legal in-ring position/stats fixture places target x=310 or 80, selects an existing unlocked move via the actual menu legality and runs the actual native action; a single designated hit-chance draw is set to .01 for each comparator. No changed move data/solver or stock body fallback. These are paired controlled exchanges, not a whole organic match. Captures show game canvas only (no HTML HUD overlay).

| Actual controlled exchange at 390×844 | Before, largest side-rope capsule excursion | After |
|---|---:|---:|
| Snap Suplex, Kojiro attacks | 31.24 px | 0 px |
| Snap Suplex, Tane attacks (mirrored) | 29.85 px | 0 px |
| Lariat, Kojiro attacks | 63.62 px | 0 px |
| Lariat, Tane attacks (mirrored) | 62.46 px | 0 px |
| German Suplex, both casts | 0 / 0 px | 0 / 0 px |
| Body Slam, Kojiro attacks | 44.26 px | 0 px |
| Body Slam, Tane attacks (mirrored) | 44.97 px | 0 px |

[Both casts, before/after same keys (left/right)](before-after-1.jpg) · [Mirrored cast](before-after--1.jpg). [Before receipt](before.json) · [After receipt](after.json). 438 baseline / 448 candidate native samples; zero page errors/failed requests. All eight hits completed normally; common actual stage metre 102.422px/m throughout, no shrink/scale change. Lariat reverse floor was moved inward by 1.9 px during approach. Damage remains normal game damage; small seeded variation can differ because preparing the Three scene earlier consumes renderer randomness before game damage variance (unchanged rules/probabilities). Camera no longer needs to widen as far to follow people outside the ring. Candidate fixture explicitly narrowed ring width to 10 px to test impossible room: no hit, no HP/stamina/momentum change; recorded explanatory log. The final explicit typed no-room return and action-menu preservation supersede the earlier fixture's boolean return; see exact final verification below.

## Actual catalogue and larger-model envelope audit

Four real role casts: Kojiro/Tane, reverse, actual packed Brokk Halver (original repository Draco skin decoded by the existing decoder for numerical diagnostic), Brokk/Kojiro reverse. Materials are omitted only in the CPU scan; actual browser captures use unmodified textures/geometry. 22 Ready moves include the separately owner-approved Dropkick and Spear; 57 ordinary eligible outcomes per cast after excluding actual anchored/diving outcomes. 228 full 30Hz + key sweeps, checked at both near-edge origins AND both mirrored directions (912 fit cases): **all fit**. No current tested Ready move broadly disabled. Lariat hit widest, Brokk reverse 4.703 m before added safety margin in initial 100ms audit. The 30Hz final placement picks a floor line at most 4.9 screen px inward, when the projected depth would cross the near/far rope, not a camera trick.

[Kojiro/Tane](fit-primary.log) · [Reversed](fit-primary-reverse.log) · [Brokk/Kojiro](fit-large.log) · [Reversed larger](fit-large-reverse.log), machine-readable JSON lines. Initial CPU envelope preflight median 34.7–38.8 ms per cast, maximum 180.7 ms; actual phone browser measured 46.6–218 ms on cold outcome+pair, repeated cached clip 0 ms. Cached by immutable move object, outcome, actual model IDs and combat state. Actual model IDs determine the stable bind size/override class, not template art sizing. No mesh vertex scan per attack, no extra model downloads or per-frame sweep; the prepared pair scene is reused for actual playback, disposed on refusal/shutdown.

## Checks / limitations

Focused geometry, reflow, preflight cache/disposal and returning same player menu if no room tests. Full local final source pass 1,079 /194 suites, type/lint/file size guards. Final source adds explicit no-room action result (ordinary player keeps turn; rival performs visible normal rest rather than a phantom attack; scripted specials unaffected). Exact final whole phone match and actual menu refusal check passed below. This is a review candidate only, not merged/deployed. No physical phone, no claim of all-model physical intersection-free ring physics.

Model: GPT-6.2 Sol, native Dot worker.

## Final exact-source whole match and menu refusal

Exact source commit 4cc0631ac29041742c197fa08808adcf071778ce, with current main 8cab8073 and actual source-quality Kojiro/Tane, official Darius, and both newly approved Ready moves. Normal title → choose Kojiro → book Tane → bell → eight ordinary legal player-menu actions (seed 12 normal reproducible chance; **no state edits or forced hit rolls**). Match ended naturally in counted pin victory and returned to gym showing 1W/0L, Level 2 and $230. Dropkick hit twice (25 damage each), Spear naturally hit (29 damage) and missed on repeat, leg drops, forearm, body-slam block and correct count. All 304 evaluated native frames inside projected ring side bounds (0px excursion), all 304 retained common actual support/native/referee scale to maximum discrepancy 1.42e-14 px/m; no JS errors or missing requests. All 38 sampled full-screen captures inspected: [whole match 1](fullmatch-1.jpg), [whole match 2](fullmatch-2.jpg), [result](match-victory.png), [gym return](gym-return.png), [actual numeric receipt](fullmatch.json). This is Chromium touch emulation, not physical phone.

Separate actual fresh normal game before first move deliberately makes the safe rope span impossible (10px test fixture only). The normal legal Snap Suplex menu action is refused; same phase (player menu), turn 1, exchange 1, same active wrestler, offense count 0, stamina 94, momentum 10, both HP 143/166, all nine menu choices identical, visible "Not enough room between the ropes for Snap Suplex." No page/HTTP errors. [Actual same-turn menu](no-room-menu.png), [before/after receipt](no-room.json). This explicitly verifies no hidden lost turn or damage/cost, not an actual ring-size limit experienced in the normal match.
