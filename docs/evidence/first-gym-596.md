# First gym and source-quality readiness (issue 596)

**Draft checkpoint.** Josh's 10:49 Central December 30 ruling allows one good area and a few
wrestlers before expanding. The ordinary title/new-career flow now presents the first gym booking
area, not the unfinished city. Choose Kojiro Sakamoto or Tane Whakatau; the other and two explicit
adult reserve opponents (Esteban Cienfuegos and Lazaro Echevarria, existing packed models) are
available as singles bouts. The actual in-ring rules, typed Ready moves, AI, result and cash/XP
progression are unchanged. Neither reserves' current packed art nor any existing move is blanket
visual approval.

The first gym keeps exactly four active wrestler records and a separate new save. It does not
load or repair the old world save, start DojoScene at title, draw random NPCs, offer unavailable
city activities/titles/tag formats, or roll random run-ins for this first slice. On leaving the ring
the actual game returns to the same booking area. The larger world code and roster assets are
retained for later expansion. If all three potential opponents are hospitalized, a rest day
advances their recovery counters rather than leaving the tiny career permanently blocked.

## Why the native source-quality pair is now visible before the bell

Three measurements on this cloud software-accelerated 390×844 Chromium (not physical phone):

1. The preceding source-quality branch booked the exact pair, but waited 120 seconds without reaching
   the normal player menu. Starting the old map from Boot queued irrelevant model sheets.
2. The curated gym removed that entire queue, but a second test still waited 90 seconds. Both
   individual 9.96/10.48 MB GLBs completed their local network requests (158/273 ms) and both actors
   eventually showed their idle pose, while the existing painter kept producing dozens of legacy
   support frames.
3. The production game poser generated just the 29 distinct frames required by ordinary singles
   and typed moves, at its original full 2048×2464 sheet resolution. Kojiro took 67.8 s and Tane
   58.8 s to render offline in the software browser. Every required frame was individually checked
   for nonzero alpha; the two caches are lossless PNGs (720,312 and 855,178 bytes). The files have
   source-model **and cache content hashes** in the paths. Source geometry, bind weights,
   4096² colour, 2048² normal/ORM and original materials stay untouched. These are caches of
   the exact existing procedural 3D pose projection, not alternate painted wrestlers or baked move
   replacements. Full source GLBs must still load before the bell. Actual authored moves render
   their live native models, not the cached idle frames.

Rebuild the optional gym cache from the official adapted source models with:

```sh
node tools/roster/faces.mjs --gym-only
```

A changed output is written under a new content hash; review it and update the manifest. The
legacy roster painter keeps its old behavior. Only the matched gym actors get full-resolution
support textures on phones, so this does not enlarge every background NPC sheet. The gym
renderer does not enqueue unused legacy poses. A failed model/cache is not published as a ready
blank body; the loading card can be cancelled, and stale cancelled generations cannot publish.

The live model renderer also uses bounded elapsed time only for late frames (>50 ms); fast
frames keep the original timing. A late frame samples each next named authored key/impact before
going beyond it, preserves impact/whiff and resolution exactly once, and leaves static held
pictures alone until actual strain. The actual immutable model bind profile is measured once
per loaded root; each cloned wrestler receives its own exact profile copy. Clone-owned skeleton
textures/render lists are released, shared source geometry/materials/textures are not disposed.

## Evidence so far

- [Ordinary new gym booking, 390×844](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/first-gym-596-lobby.png) displays four exact identities and
  no city/map queue. Title ready in 4.1–8.0 s and **zero GLB requests** before a booking.
- [Actual source-quality match menu](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/first-gym-596-menu.png): exact Kojiro/Tane reached the
  player menu from cold booking in 4.9–6.4 s, both visible with the source-model poses.
- [Live first Quick Jab frame](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/first-gym-596-jab.png): both actual source models render the
  authored live move, not a stand-in. In the natural game test Quick Jab, Body Kick and Body Slam
  were enabled through normal action rules. Quick Jab and Body Slam visibly completed, Tane
  became down and a legal pin was possible. The preceding natural run crashed in Chromium on
  the fourth turn before a full result; it is not a match acceptance. In the last bounded
  retest after model profile caching/disposal, Quick Jab then Body Kick completed
  (Tane HP 166 → 146 → 116); the browser's measured JS heap was 24.1 MB at ready,
  25.4 MB at first attack, 23.1 MB at second, 26.0 MB at third. The same final natural retest continued to eight legal turns, including Body Slam, Camel
  Clutch and wrench. [Visible hold](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/first-gym-596-hold.png), [victory](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/first-gym-596-result.png),
  [return to booking](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/first-gym-596-return.png). The game recorded one win, no losses;
  no DojoScene, no page errors, no missing requests. JS heap at turn eight was 25.1 MB and
  25.56 MB at victory. This is a complete actual selected-pair game journey in emulated
  390×844, not a claim of physical-phone framerate or approved animation quality.

## Second booking (review repair)

The independent review reproduced that Phaser registers `ring_3d` globally, so the second
`addCanvas` returned null and the ring became `__MISSING`; `model_pair` also retained the
first battle's canvas. The revised scene reuses the immutable ring texture and explicitly
releases only its own pair canvas and cloned render resources on shutdown (including
late model loads and active/held pairs). The gym no longer runs unrelated rival-clash
simulation on match results; paid rewards, win/loss statistics and real injuries still apply.

One bounded natural rematch test: the same 390×844 browser booked Kojiro against Tane,
completed ten legal turns and won. First menu 4.766s cold; JS heap at result 24.11 MB.
After returning to booking, `ring_3d` existed, `model_pair` was absent, all three opponents
were bookable and no one was jailed. Rebooked Tane in 423 ms warm; both bodies and the
actual ring visible. A second live Quick Jab used the new pair canvas (identity equality,
22,262 nontransparent pixels), ended with the normal player menu and 27.55 MB JS heap.
No page errors or missing resources. [Rematch menu](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/first-gym-596-rematch-menu.png),
[rematch live move](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/first-gym-596-rematch-live.png). The second bout is not claimed finished.

The additional 34 focused tests cover active/held/settling disposal, late scene load,
no resumed cancelled turn, no cross-scene texture removal, stable rival pool, real win/loss
accounting, save/reload and each opponent rebooking. Earlier visual proof precedes the
independently approved Knife-Edge Chop; its exact main blob is retained in this branch.

The old painted referee and flat ring are visible and explicitly separate unresolved visual
work (#590/#608). Managers are not enabled for this first booking area yet. No claim of
physical phone GPU performance, full roster curation or hosted deployment. Existing model/
move visual and actual match acceptance remain required before playable release.

Focused checks cover curated identities, saved progression/reload without touching the prior
world save, immutable model and cache paths, failure-closed sprite readiness, stale bell/
match generations, independent measured profiles, clone resource release, and exact impact/
late named frames and turn promise completion. The game and modern editor bundles build.
No broad local CI rerun, generated dist commit or deployment.
