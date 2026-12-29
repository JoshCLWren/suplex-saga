# Handoff

## Current landing direction (December 29, after 0.110.0)

Main is now release 0.110.0, commit `167f12c04bcb599217663d3d64f0bd969bc96d21`, containing the owner's original timeline/rotation. The owner now directs the existing single [integration request](https://github.com/JoshCLWren/suplex-saga/pull/631) to main after green checks, not a new feature-only request. Its base has been retargeted to main 167f12c0; the earlier check was built against the previous feature base and rejected inherited main release dist. The new comparison has no dist or package change and awaits fresh CI on main. This branch merges main while preserving its package and dist objects, operator commands, and the reviewed repair of owner rotation (proper world-axis math and atomic cancellation). No version bump or dist regeneration is part of this integration. Real model checks in the local checklist are evidence still to collect, not a new merge gate beyond the owner's current direction.

Owner's editor runs at http://127.0.0.1:8010/file-editor (user unit move-editor, folder ../suplex-saga-editor-live, dot/owner-timeline). Background agent loops and nudge timer, plus suplex stop/start/status/help/log controls, are recorded in [operator commands](docs/suplex-command.md) from main; their older feature-only merge destination is superseded by the current owner instruction above. Do not overwrite these local jobs. Direct joint dragging, split views, quick poses and import recovery are now integrated; sticky attachment remains in a separate work lane.

## Move editor — active continuation (December 29)

The last feature-branch integration remains `9eb1dd82dd77d21f34d252e421378093187cd066` (the reviewed integration at `3d285a3c0afe3014e997d81cc15f99ef0e7d8bce`). **The prior feature-only direction is historical; use the current owner instruction above.** The earlier integration summary below is retained as its receipt.

Current combined code checkpoint on `dot/editor-integration`: `1aed6d4ae86e214f8675353361bba3e4dcf8d7a3`. All source lanes independently passed, integrated owner rotation first, and then four others. Final overlap resolutions require another model’s exact-head review before any feature integration. No feature-branch write or release occurred. Four active lanes maximum.

| Lane | Reviewed tip | Integration checkpoint | Independent review |
| --- | --- | --- | --- |
| Owner timeline | `701a8d13` | `91fd555e` | Terra [pass](https://github.com/JoshCLWren/suplex-saga/issues/619#issuecomment-8193968467) |
| Owner rotation + repairs | `7df9aacb` | `33c2deaf` | Terra [pass](https://github.com/JoshCLWren/suplex-saga/issues/619#issuecomment-8194307981) |
| Import/recovery | `1ddbbbaf` | `196d377a` | Sol [pass](https://github.com/JoshCLWren/suplex-saga/issues/620#issuecomment-8194138044) |
| Quick pose presets | `0ee87891` | `c611da00` | Terra [pass](https://github.com/JoshCLWren/suplex-saga/issues/619#issuecomment-8194199374) |
| Direct body manipulation | `2a34e2b9` | `df3f95fe` | Sol [pass](https://github.com/JoshCLWren/suplex-saga/issues/619#issuecomment-8194250653) |
| Simultaneous views | `65369b40` | `1aed6d4a` | Sol [pass](https://github.com/JoshCLWren/suplex-saga/issues/619#issuecomment-8194298675) |

Owner timeline and initial rotation authored by Claude Sonnet 5.6; repair and other implementation lanes by GPT-6.2 Astra. Owner timeline ref `89360504` was unchanged and exact body slam blob `52ec8584a19f0a5913091240e72035b54b65806e` kept. Combined overlap resolution uses one pose document, actual body surface picking in each viewport, frozen axes during gesture, per-pane markers and world-axis rotation grips. Entry 398 lines.

Exact combined local checks: `pnpm check` 124 files / 703 tests passed; pinned Prettier checked all 38 changed code files. Synthetic Chromium verified direct elbow/body surface selection from both desktop and phone, anchor preservation, simultaneous views and independently frozen drag axes, one undo/save, intermediate key insertion, rotation Escape/cancel/undo/reload, all 44 German Suplex keys at both widths with no page scrolling, import persistence and same-file/corrupt-history recovery, Ready/export/reimport; six individually labelled quick-pose controls, actor independence, inserted key and saved/undo verified separately. Both exported Ready files passed game file playback at three outcomes and three size pairings. No real roster visual proof; all 92 production files remain draft pending actual owner polish. Local playability previously verified using a temporary imported Ready fixture only. The next owner priority after these is sticky body attachment (dropping a hand/foot onto a named part, showing the target, following the part as it moves). Private hosted storage/Ready handoff and real owner-polished existing/new moves remain outstanding.

Local Agentastic's [test audit](https://github.com/JoshCLWren/suplex-saga/blob/eb8c6c55265067344f8a3751535231fcfb7a55ca/docs/local/agentastic-1229-1115.md) (commit `eb8c6c55265067344f8a3751535231fcfb7a55ca`) is test-only, reported 695 tests passing on its own checkout and no production fault in covered paths. Its proposed guards cover move loading/import persistence, saved-source validation, match stance mapping, prop spans/easing, pairing-only drags, corner anchors, blend limits, library search, mesh bounds and plant transitions. Review against current integration before taking any of its tests; in particular its old damaged-saved-revision rejection expectation must be reconciled with the approved recovery behaviour. That audit did not itself establish actual wrestler appearance or end-to-end interaction quality. Use [local acceptance](docs/editor-local-checks.md) for actual roster visual checks, including direct elbows/knees/chest/head, both views, and quick pose buttons.

## Move editor integration: current branch checkpoint

The only integration branch is `dot/editor-integration`; nothing here is a release. Timeline and version history, new-move creation, clipping/hand controls, stage overlays, reference-media drafting, saved-source selection, file-based game playback and the measured-body poser now share a tree. All three source lane tips below were written by GPT-6.2 Astra and landed as separate two-parent merges:

| Lane | Reviewed tip | Integration commit | Independent reviewer |
| --- | --- | --- | --- |
| Saved-source picker | `072a1c62` | `52cb8b85` | Terra, receipt 8191783227 |
| Reference-clip drafting | `ede696fb` | `96030dcf` | Sol, receipt 8191805938 |
| Game loading, measured surfaces and KO | `7a78c41d` | `d71f9f67` | Terra, receipt 8191842369 |

The merge reconciled the camera-turn constant, split transport/file controls, and added an explicit missing-impact assertion. The full integration (including identity and restored-outcome fixes) passed independent Terra review (receipt 8192607537). The formatting-gate repair passed further independent review (8192737969), preserving behavior and keeping the entry below 400 lines. The final test-only career fixture import on `3d285a3c0afe3014e997d81cc15f99ef0e7d8bce` passed Terra review (8193073145). These receipts apply to the reviewed code; no new release.

Three real-model report lanes have since been integrated separately:

- Extraction integrity `f2382387` (Terra receipt 8192459105), merged at `33f86b81`: 17 of 19 actual extractions preserve the raw pose arrays and authored contact/key metadata; original camel clutch and splash remain in place because their authored landmark names need reconciliation. All 92 move files passed move:check. Full extraction check 672 tests passed. [Reproduction and disposition](docs/extraction-integrity-618.md) and [original report](docs/extraction-results.md).
- Phone playtest fixes `4ec09634` (Terra receipt 8192469222), merged at `9e6172ed`: repairs observed mobile creation/booking/signage issues and preserves existing playtest script improvements.
- Visual editor fixes `d8a4ee11` (Sol receipt 8192470983), merged at `5ff5ae73`: responsive stage, dense timeline accessibility and bind-pose clipping repairs; merged both clip inbox and favicon routes. [Original local editor report](https://github.com/JoshCLWren/suplex-saga/blob/dot/local-checks-agy/docs/editor-local-results.md). The actual roster still needs the local visual acceptance, not just stand-in rigs. The earlier scanner timeout is already addressed by the integrated poseSequence fix; do not increase its timeout.

Final code checks: `pnpm check` passed all 679 tests (118 files); all 99 changed code files passed pinned Prettier. Synthetic Chromium at 1280×800 and 390×844 showed 44 German Suplex keys without scrolling or overlapping labels. Reference rigs passed editing, repeated drag, Escape cancellation, undo, revision history, restoring older/newer outcomes, reload, create, Ready, export/reimport, and production file poser playback across three outcomes × three size pairings. The independent identity fix `cd0df460` (Sol 8192546116) fixed cross-ID undo, stale async picker responses and the bundled-version choice; see [review reproductions/dispositions](docs/editor-review-reproductions.md) for the [DeepSeek report](https://github.com/JoshCLWren/suplex-saga/blob/dot/local-review-freebuff/docs/review-freebuff.md). The scanner timeout was resolved by sequential posing rather than raising the limit. The saved-only move loader was fixed by saved-first selection; Ready export retains Ready status instead of silently downgrading. Body slam is intentionally not re-extracted, camel clutch and splash extractions are parked for semantic landmark mapping, and five missing clips need actual export.

All 92 production files remain drafts intentionally. They are not a playable Ready catalogue. The CI career harness imports a temporary validated Ready fixture via the ordinary Import UI instead of auto-promoting drafts; the real 390×844 local harness completed seven turns and 728 actual backend frames. No claim that production moves are ready or that synthetic rigs establish actual wrestler appearance. Actual assets, roster/contacts, edited and newly created moves with all outcomes, and a complete watched match remain in [local checks](docs/editor-local-checks.md). Hosted CI for the single [integration request](https://github.com/JoshCLWren/suplex-saga/pull/628) passed at `3d285a3c`; it was merged into `feat/opengame-wrestlers` at `9eb1dd82dd77d21f34d252e421378093187cd066`. No code went to main and no game release occurred. This branch’s handoff is a documentation-only follow-up, not another integration request. Earlier handoff notes below are historical.

## Move editor (December 29, the current priority; read first)

**Now (Dec 29 morning):** `feat/pose-from-file` (#625) has posing and loose limbs; `feat/clip-to-file` on top has
extraction from the old animations and a body slam posed from the owner's reference GIF. The owner will polish that
slam later ("I'll fix it later"): in the old animations he saw no body slam, so copying them is only a starting
point. Dot reviews both and starts the editor (#619). Renders for the owner: from behind the lifter, as MP4 (a GIF
did not load on his device). New: drop a clip in the editor, get a drafted move (#626).

Owner approved `docs/plan-move-editor.md` after ten rounds of questions. Parent issue #622, pieces #616 to #621.
#616 (format) is merged. #617: `feat/pose-from-file` poses roster men from a file and draws a picture strip
(`pnpm move:strip`); still missing clipping warnings, size classes from the model, weapons and palm direction. Nothing goes to the owner until all of it is done. Older sections below that
say otherwise about moves or the editor are history.

## Restoring the 2D game with 3D men (December 29; read this first, and update it every turn)

The owner: "KEEP TRACK OF THIS AS IF YOU ARE GETTING REPLACED EVERY TURN". Update this section after every step.

**Where:** this computer, `/mnt/extra/josh/code/suplex-saga-opengame`, branch `feat/opengame-wrestlers`.

**The ask:** keep the 3D art and 3D moves; everything else works the way it did in the 2D build (`v0.106.2`). How
that played: `docs/how-it-played-2d.md` (owner's copy: https://claude.ai/artifact/HoyoYmXbU9XtMG8aJatj3K).
Release 0.108.0 broke it by drawing a 3D layer over the whole game. The owner plays from a phone. Nobody else
plays the game, so a release is only a commit. Ask with multiple choice when unsure; do not guess what they mean.

**The owner's answers (ten rounds of questions, all binding):**

1. Stance was what looked un-wrestler: copy the 2D painted pictures pose for pose (wide feet, bent knees, chest to
   the viewer, elbows out, hands up). One stance set for every man, as in 2D. Every picture must look right.
2. Keep each character's own body shape. Same size on screen as the 2D men.
3. Smooth 3D motion, in the same places and at the same moments as 2D.
4. Brighter (too dark and muddy) and sharp (blurry).
5. Moves are seen angled like 2D (chests and faces show). Only moves that exist in 3D are offered.
6. Portraits stand naturally, not arms-out.
7. **Women are gone completely** (not kept for managers). Grown men and creatures (monsters, robots,
   animal-headed) wrestle; no kids. Managers and other people become 3D later.
8. Check in at each step with 2D and 3D side by side: stance first, then moves, then portraits. Wait for a yes.

**Done, not yet approved by the owner:**

- The 3D overlay is deleted; the 2D engine draws the match again (referee, managers, apron, tags, ropes, text).
- `src/scenes/three/poses.ts` and `poser.ts`: a bent-skeleton pose for every 2D sheet picture. Models face +X.
- `src/scenes/stage/modelMove.ts`, `three/pairRenderer.ts`, `data/moves/threeDImpact.ts`: 3D move clips play
  inside the 2D ring. Filmed: body slam, lariat, chop, clutch, blocked suplex. Seen before the facing fix.
- `assets/3d/faces/` was re-rendered from the models with the facing wrong (side-on): redo at the portrait step.
- `tools/roster/faces.mjs` renders portraits; `_stance.mjs` is a temporary comparison harness.

**Step 1 (stance): owner said yes** ("Yes, do all poses").

**Now:** step 2, match every other sheet picture (walk, hurt, pin, tag, ...) against the 2D one, send side by side,
wait for yes. 2D sheets for reference: a `v0.106.2` worktree (scratchpad `v2d`), `tools/playtest/_sheet.mjs` there.

**Owner, December 28: "I'm not going to click through a questionnaire all night. Just get it to feature parity with
what 2d had (aside from moves)".** This replaces the yes-at-each-step check-ins: stop asking, finish, then show.
Still pictures are done (`three/stills.ts`), open hands in the ready stance.

**Parity work done (December 28), committed locally, not pushed:** every between-moves picture posed; portraits
re-rendered standing naturally; street clothes and uniforms painted again; weapons in the 3D fist; champion's belt;
gym and fan-contest pictures use the 3D man; women and child-like characters removed from `data/openPool.json`
(by eye from the portraits). Filmed singles, tag, cage at phone size: 2D staging is back.

**Checked at 390x844:** new game, map, booking, a full singles match to the result, tag, cage, battle royal (not to
the end). Painting is done in small pieces and the bell waits until everyone is visible. **Not checked:** landscape,
desktop, a real phone, claude.ai. **Still unlike 2D:** soft sprites on phones and no restyling (issues filed). **Owner report, Dec 29:** "wrestlers move awkwardly ... sometimes they lay down for no reason". Fixed in the
stage (`src/scenes/stage/settle.ts`), no clips changed: men the rules drop are seen falling (haymaker, missed
running moves), a thrown man no longer stands for a moment before lying, and an attacker rises through a sit.
Still awkward and not touched: the walk-in before a move, and the step between a clip and the painted stills.

**December 29:** the game page now serves this branch (owner asked to play it on the phone). It is **not merged to
`main`**. Main got five reviewed moves as 0.108.1 (held back from matches, no match clips). 12 pull requests stay
open: four moves repaired and waiting for re-review; the ones built on the removed 3D match layer are probably
obsolete (ask the owner before closing).



**Next:** every other pose against its 2D picture; full-size sharp sheets and brighter light; moves (side by side);
remove women from the pool (`src/data/openPool.json`; portraits of all 720 numbered by
`git show v0.108.0:assets/3d/faces/sheetN.webp`, 8x6 a sheet) and rebuild packs; portraits; `pnpm check`; release.

**Not checked:** `pnpm check` since these changes; a full bout since the poses; cage drawing with 3D men.

## 3D characters released in 0.108.0 (December 28, night; read this first)

The 540 OpenGame wrestlers are in matches and on the map, on the private game page. A page version holds at most
256 MiB; this one is about 238 MiB, so there is little room for more.

- Models on the page are the shrunk ones: `tools/roster/shrink.py` (from the full ones in
  `../suplex-saga-art/opengame/comic/` into `assets/3d/men/`, not in git). Shrunk copies: `../suplex-saga-art/opengame/small/`.
- A version also holds at most 512 files, so the game loads the men four to a file from `assets/3d/packs/`
  (`tools/roster/pack.py`; rerun it when the pool changes).
- Page files: `index.html`, `dist/bundle.js`, and `assets/` without `3d/men/`, `sprites/parts/`,
  `backgrounds/*.png`, `3d/quaternius/`, `3d/match/opengame/`.
- Owner chose to ship without: the cage (#607), referee, staff and managers (#608), weapons and run-ins on screen.
- Not looked at: the owner's own phone; map sprites are still soft.
- A private staging page from the size test can be deleted: https://claude.ai/artifact/Lw8UjLW5KX6gSjNnNaqdbb

The open PRs that paint faces or match the 2D look (#594, #595, #597) are superseded.

## Coordinator stopped by the owner, December 28, about 3:35 pm Central (read this first)

Released: v0.107.3 (this note; game code as in 0.107.2). Only the coordinating Claude session stopped; Dot, duet and the other agents were told to carry on. No pulse is scheduled.

**The game cannot be played properly.** 3D singles matches, on by default since 0.107.0, are broken on a phone: men
at the screen edges striking air, ropes across them, and pins, referee, managers, run-ins and throws outside hidden
under the 3D layer (#596, #590). It was released without being played at phone size. Turning the old 2D matches back
on was offered and not chosen. Before any release: tap through a whole match at 390x844 and watch it move.

**Owner's words:** the game is 3D only; men must look like their 2D selves; build art by script rather than ordering
paintings; everything modular. The Move editor's pause did nothing on their phone.

| Work                               | Where                                             | State                                                               |
| ---------------------------------- | ------------------------------------------------- | ------------------------------------------------------------------- |
| Phone match fix (#596)             | `freebuff/match-3d-phone`, no PR                  | unfinished, unverified, last commit is wip                          |
| New proportions and moves          | #591                                              | review passed, not merged                                           |
| Men's own colours and build (#582) | #594                                              | changes asked (boots, wristbands); Capy's follow-up not re-reviewed |
| Painted faces in the match         | #595                                              | unreviewed; paintings in `../suplex-saga-art`                       |
| Faces by script (#593)             | #597                                              | not usable: broken from front and side                              |
| Phone Move editor (#598)           | `agentastic/editor-598`, no PR                    | stopped half done, wip                                              |
| Dot's 3D moves                     | #501 #551 #553 #564 #565 #571 #578 #583 #587 #589 | several fixed and awaiting re-review                                |
| Tag matches in 3D                  | #552                                              | unreviewed                                                          |

- Move editor on the phone: https://claude.ai/artifact/QeaX7EkQyTyLxfu9RzYUA7. Its files were patched by hand
  (pause, library addresses, Save as download); those fixes are not in the repo until #598 lands. Pause fix is
  unconfirmed by the owner.
- Game on the phone: https://claude.ai/artifact/AhMpdCVY29TrhKKsviBj23 (0.107.2).
- Pillowfort: faces 00-04 and mohawk hair collected; faces 05-08 ordered, not downloaded.
- Older unpushed or uncommitted work from other agents: worktrees `../suplex-saga-508`, `-cx261`, `-cx281`.

## In progress: the playable 3D match (#264, branch `freebuff/match-all-moves`)

- `tools/blender/export_gltf.py` builds every spec in `tools/blender/moves/` into `wrestlers.blend` and exports the
  clips and `<move_id>_A/_B` to `assets/3d/match/wrestler.glb` (20 moves, 52 animations).
- Singles ring matches draw two live 3D wrestlers in a fixed side-camera three.js ring over the Phaser canvas
  (`src/scenes/three/`). The match loads `assets/3d/match/painted_a.glb` (with a separate skinned `Hair` mesh) and
  `painted_b.glb`, built by `tools/blender/build_match_wrestlers.py`; steel cage matches and brawls stay 2D.
- The match menu offers every built 3D move (`src/data/moves/threeD.ts`, quick jabs first), with rules from the move
  library; vertical suplex and kneeling side slam are 3D-only additions in `src/data/moves/threeDOnly.ts`. A move
  waits for the longer of its 2D keys and 3D clip, and a rival attacker mirrors the pair (landed and missed).
- All 20 built moves play their clips; a slam leaves the man down until his next move. Top Rope Splash is shifted
  from corner sheet space to centre stage (mirrored for a rival attacker).
- `tools/blender/check_clipping.py` reports arm/chest clipping in `Idle_Loop` and `quick_jabs_A/_B` on the current
  body. Reshaped bodies are being fixed in `tools/blender/builds.py` (`capy/proportions`); rebuild with `--model` or
  replace the two GLBs to drop them in, then rerun the check.
- The 3D stage draws the venue's painted arena and crowd backdrop (`ring_<venue>_bare.webp`) behind its transparent
  canvas and uses a closer fixed camera so both men are larger at 390x844, 844x390 and 1280x800 (`freebuff/match-arena`).
- Unproven: the owner's real browser (headless Chrome with SwiftShader cannot screenshot two WebGL canvases together, so
  the check copied the 3D canvas to 2D). A proper get-up transition and syncing a downed man to his ring position
  between turns are not built yet.

December 27, 2026, about 12:05 pm Central. The owner is traveling and asked for a **fresh Opus session** (token
review: rereading a long session was three-quarters of Opus cost). `AGENTS.md` has the commands, layout and rules.

## State (v0.106.0, December 28)

- GLB clips now bake IK grips per frame (`tools/blender/export_gltf.py`); `tools/blender/check_glb.py` measures
  every built move and bone (worst 0.003 mm). Re-exported `assets/3d/match/wrestler.glb`; before/after frames in
  `/mnt/extra/josh/code/suplex-saga-art/arms_{before,after}.png`. PR open for review.

## Start here (new Opus session)

How work flows now (`docs/agents/job-board.md`): **Dot** (ChatGPT, Astra 6.2, cloud) builds Blender moves on `dot/*`;
**duet** (Claude Sonnet, cloud) reviews Dot's PRs and builds `sonnet` issues on `sonnet-a/*`, `sonnet-b/*`; **Opus is
the only merger**: batch ready PRs on a `release/` branch, `pnpm check` + build + `career.mjs`, bump version, merge
`--match-head-commit`, `gh release create`, then update the game page (below).

1. **Relaunch the Sonnet watcher** (it was a subagent of the old session and died with it): Agent, model sonnet,
   background; every 5 minutes it reviews duet's PRs, nudges Dot and duet through Firefox (`~/.local/bin/ff-tab`, tabs
   `^Dot` and `Duet`), logs to the scratchpad `watcher.log`, and sends main `READY: #n sha` (batched: 2+ ready, or the
   oldest waited 20 minutes), `DECIDE` (balance, Open questions in game-design.md, any new CI job or gate) and
   `BROKEN`. Review checklist it enforces: tests for rule changes; no dist or version; files under 400 lines; no code
   that repairs or migrates old saves; tests must not depend on the random new game.
2. Re-create the hourly backstop cron (release anything ready the watcher missed; relaunch it if dead).
3. **Game page**: slug `4e84d488-1d1b-445f-9c16-43d39164eae4`, at 0.101.0 (read its live version with `get_artifact`). After each
   release: `sed '/^\/\/# sourceMappingURL=/d' dist/bundle.js > dist/page-bundle.js`, `publish_files` it as
   `dist/bundle.js` (the path must be inside the repo), label = version, then delete the temp file.

## Move editor (#598, PR #601, December 29)

- Hosted builds refuse unmanaged folders. Use an empty folder for the first build.
- Run `node tools/move-editor/check-hosted.mjs <local-site-url>` against the served hosted copy in Chrome.
  It checks pause, the inverted foot at snap suplex frame 20, body edits, timing, borrowing and downloads.
  Permission failures are simulated. Physical phones and the live host remain unverified.

## State (v0.104.1, December 28, morning)

- Released: Irish whip heads stay apart, superplex lands mid-ring (#505, #506), issue sweep notes (#507).
- Owner (Dec 28): release and merge reviewed green work without asking; no model reviews code it wrote; no PR or
  issue numbers when talking to the owner.
- In flight: size jumps #508 (Vibe, #509), move builder from pieces #510 (Agentastic, #514: all six steps in
  `tools/move-editor`, old 2D editor retired, draft PR #531), bug hunt (Capy), lariat #495 (Dot, daily cap).
  One test failed once under load and is being hunted.

## State (v0.103.0, December 27, about 7:30 pm Central)

- **Open-issue sweep (Dec 27, evening):** closed 31 issues that were already merged into `main` (the agents' pull
  requests said `Refs`, so the issues stayed open): #176, #179–#182, #194, #204, #213, #215, #216, #220–#222,
  #224–#226, #229, #236, #240–#242, #294–#298, #305, #312, #414, #415, #498. Also closed #319 (already merged) and
  #144 as superseded by the #182 ruling. Two data-only PRs are open for review: #505 (Irish whip grab — the two
  heads no longer overlap) and #506 (superplex — both men land centred in the ring). What is left in the open list is
  mostly `needs-art`, `needs-owner`, ideas, the Blender move queue, and #199 / #214 / #239.
- Released through **v0.103.0** (move chain editor #494). Game page at 0.101.10 (bundle unchanged since); progress page
  at 18 moves (slug `41453f63-4498-4e1d-814e-6adbca83510c`; update it whenever a 3D move ships).
- **Roles (owner, Dec 27):** Opus main only releases and solves what the agents can't; it writes no code. Dot (Astra 6.2,
  with subagents) builds moves and tools; duet (Sonnet) reviews and builds `sonnet` issues. **The local Codex CLI is
  off** ("Kill codex work"): start no Codex runs until the owner says so. Unfinished, unpushed Codex work sits in
  worktrees `suplex-saga-cx281` (#281 weapons in hand) and `suplex-saga-cx261` (#261 elbow drop landing).
- **Antseed free models** (owner asked to try): via `~/.npm-global/bin/antseed opencode --model <id> run ...`, buyer
  balance 0, so only free ones answer (deepseek-v4.1-flash, glm-5.3-flash). A read-only triage trial on glm-5.3-flash
  timed out after 25 minutes; not good enough for real work yet.
- **Running lariat (#495):** the owner rejected v3 ("embarrassing") and v4 (PR #501: the run and the arms; arms flap
  like chicken wings). Dot is building v5 from the brief on #495. Before showing the owner any move, check every frame
  for the whole body, arms included. An arm/pose check in the validator would be a new gate: only if the owner asks.
- **Dot's queue:** #495 lariat v5 first; #486 Anvil Press Slam and #496 Titan Pile Slam (review changes); #492 pose
  tweaking in the chain editor (follow-up to #490); the body slam #285 (v5 became the kneeling side slam, #478).
- **duet:** #499 real names for every made-up move (#498; display names only, ids stay).
- Owner decisions today: `docs/decisions.md` (oxlint gate #385; #219; #229); plus Codex on/off as above.
- The old notes below (3D into matches, overnight Blender) are history; #273/#275 are Dot's (branch `dot/blender-275`).

## December 27, shared Blender channels (#250)

On `codex/shared-gaps`, all six families accept optional `channels.keys` for root pivots, leg support,
grip changes and wrist targets. See `tools/blender/README.md` and the `iron_forearm` proof (#429).
Its v1 GIF and frame sheet are in `docs/evidence/blender/`. Review A's fast approach and hand withdrawal
(pop warning at output frames 1, 4, 22 and 23). Independent visual review is pending. Slam carry code
remains with #285. The new channels leave the default family fits in place, including the drop elbow fit.

## December 27, overnight: Blender moves (#244, #246, #250)

The owner went to sleep around 1 am asking for no surprises. Read `docs/overnight-2026-12-27.md` first: what was done
overnight, in one page. Standing setup:

- Moves are made in Blender 5.3 (`blender`) on Quaternius CC0 bodies in our palette, written by script; the owner only
  judges GIFs. `tools/blender/README.md` has the commands and a table of moves and their state.
- Astra (the owner's anatomy assistant) writes each move's sheet through the Codex CLI at low effort, read-only
  (`codex exec -c model_reasoning_effort=low --sandbox read-only`). Its sheets are in `docs/moves/`: the suplexes plus
  the base move of every other family. The owner's plan: Astra defines the moves, Claude builds them.
- Pipeline: sheet (Astra's numbers, `moves/<move>.sheet.json`) -> family builder (`families/suplex.py`, only family
  so far) -> move spec (`moves/<move>.json`) -> `render.sh --move` builds, renders and validates in one Blender run.
- Validator: errors are physical, warnings artistic; every rule has a broken and a legitimate fixture
  (`tests/run.sh`, 9/9) and rules tests run in CI (25). `tests/equivalence.sh` holds each move to its stored pose.
- Not in the game yet. Owner decisions (Dec 27 morning, #264): 3D men in matches with only the built moves, painted
  heads on top, camera turned ~15 degrees; grapple overlaps capped at the approved depth (#246, `cap_overlaps.py`).
  Character art orders stay on hold.
- With the owner at the computer, ask before clicking or typing in their Firefox (memory).

## Basic Blender movements (#271, refs #264)

- Owner previews are in [docs/evidence/blender/basics](docs/evidence/blender/basics/).
  [tools/blender/basics.json](tools/blender/basics.json) maps the basic game poses and transitions to
  inclusive Blender frame ranges at 30 fps. The walk and sprint steps sample quarter points of their loops.
- The previews use the saved library actions on a temporary solo copy with Wrestler A reset to his upright
  stage transform. The face-up pose holds the fall's endpoint. The face-down pose uses one `Swim_Fwd_Loop`
  frame with the listed vertical offset in Blender units to put the mesh on the mat. The get-up starts tucked
  on the back and uses the recovery at the end of `Roll`. `Dance_Loop` supplies the taunt for `flex`.
- Owner review is pending on #271. Sprite integration is tracked in #273.

## Start here: next round

The owner's own words on where the game stands: "the game is fun just randomly doing GTA-like stuff but there's no
rails". Two things matter most, in this order:

1. **#226, the player's man is out-damaged.** In 5 of 6 logged matches rivals hit harder (5 vs 18.5 per hit against
   Steel Crew). Not the type chart: `rivalEdge` adds damage and health, and `hitDamage` caps a rival's type bonus
   but not the player's type penalty. Write a test that equal fresh men trade roughly equal damage, then tune.
   #219 (first bookings against a hard counter) and #229 (resting never worth a turn) are the same balance pass.
2. **#223, a story led by the manager.** Nothing starts until you pick a manager; his storyline sets the goals.
   Decided: stories are chapters with no end, and the game's main test is a new game playing the first chapter to
   its end on a phone. Still open: what each manager's story is, changing managers, what stays open mid-chapter.
   **Ask those first** (AskUserQuestion, multiple choice) before building.

**Design doc cleaned up (December 26, 0.71.2).** `game-design.md` was rewritten so each topic has one current
answer; superseded text is gone (git keeps it). New rulings from that review: street fights with wrestlers start a
feud, no robbing wrestlers (#172); a jail riot is a planned event (#231); Pillowfort only paints; the 3D trial is
closed. When a ruling changes, rewrite the old text instead of appending.

After those, in rough order: fighting on the floor (#216, then #217 chair and bell with a DQ if the ref sees, #218
table), throw-outs that go over the top rope (#213), superplex landing spot (#214), bank teller, loan shark and queue
(#220), hospital (#222, open questions), tap a thing on screen to use it (#225), dives and apron moves (#224). Art
orders waiting: supermarket clerk with mop and bucket (#221), grim reaper for Supernatural men (#227), lead pipe
grip (#215).

Never played through yet: tag matches, the jail and guard desk, training, slipping on a phone.

**How the play session worked (do it again).** `node tools/playtest/session.mjs <log>` serves the game on port
8000, rebuilds on every page load, and writes everything that happens to the log (screens, money, each turn's health
and stamina, menus, choices, commentary, errors). The owner plays and reports; Claude reads the log, fixes between
matches, and tells the owner to reload. Stop the server when done. The owner's screenshots land in `~/Pictures`.

## December 26, late: refactor, engineering, bones spike

- **0.72.3, god files split (#238):** `BattleScene` 3859 to 379 lines, `UIManager` 3080 to 434, `gameState` 3285 to 734,
  `DojoScene` 2165 to 533. New modules in `src/scenes/battle/`, `src/ui/screens/`, `src/systems/state/`,
  `src/scenes/dojo/`. Behaviour unchanged (20,000 random menu states and 86 UI views compared with the old code; watched
  at three sizes). Follow-ups: #239 (narrow interfaces), #240 (playtest scripts), #241 (squat spotter line), #242.
- **Guardrails (#235):** project `.prettierrc.json`; no source file over 800 lines (`tests/fileSize.test.ts`); CI plays a
  phone career. Next: ESLint, then `docs/ARCHITECTURE.md`. Owner: "Make this a real project as you go."
- **Bones spike (#234):** bone math in `src/systems/bones.ts`. Bending a painting: rejected (stretches the chest or tears
  the shoulder). Posing the December 24 parts by script: front view promising, side view bad; owner: "I don't think you
  have the art you need and I don't think you're posing them well." A new parts sheet was ordered in Pillowfort
  (`docs/guides/bones_parts_order.txt`, `rig_average.png`); collect it, check proportions against `body_average.png`,
  then pose by dragging limbs in the move editor, never by typed numbers. Stills in `docs/evidence/bones-234/`.

## 0.71.0: from the owner's play session (December 26)

The owner played a new game on `tools/playtest/session.mjs` while Claude read the log. Fixed in 0.71.0:

- Standing men stand still and shift now and then; tired and hurt men breathe harder and more often.
- A broken hold no longer leaves the escapee stuck in the hold's pose (camel clutch arch).
- A man taps out while still caught in the hold; the hold lets go after.
- A man who gives up says so in a balloon. The player's own man never quits on his own (Run away is his choice).
- No crowd bar in brawls. Floor props start against the wall (one stood on a trash can).
- Supermarket brawls: food only (chair, plank and lid gone); men slip more the more food is on the floor.
- Bank: no fighting and no floor weapons. Supermarket map: no floor weapons.
- The rob-or-spare choice ignores taps for 0.8 s (a punch landed on Rob and put the owner in jail).
- Stable names come from a list of normal names; old saves' rival stables are renamed on load.
- Ground weapons last 3 uses, not 1 (saved ones are topped up). Durability was never removed.
- Supernatural men: a skull rises off their hits, purple mist at their feet, now and then a grim line.
- The battle menu lists only what he can do now; no button starts yellow and special actions lost their gold glow.

Filed from the session: #213 to #227. The big ones: #223 (a manager-led story; owner's idea, open questions),
#222 (hospital), #220 (bank), #221 (supermarket clerk with a mop), #216 to #218 (fighting on the floor), #219
(first matches against a bad style matchup), #226 (the player out-damaged), #225 (tap things on screen), #224
(dives and apron moves), #227 (painted reaper), #229 (resting is never worth it; now offered only when tired).

## Plan for the moves (owner pick, December 26)

Painted two-man moves are parked (#206). Instead: impact first, then the move tree (#210, `docs/move-tree.md`):
one base move per family, the owner judges each base on all four bodies, and the family follows it.

**0.69.0, impact (#209):** the pause on contact, camera shake and sparks scale with the move's power
(`src/systems/impact.ts`): jabs stay quick, finishers land with a big pause. Watched: jabs, body slam and meteor
powerbomb at three sizes. Shake and pause are hard to see in stills; the owner has not felt it yet.

## 0.68.0: the moves are back to v0.57.0's

Every two-man painting is off (`PAINTED_WINS` in `src/data/moves/pairs/winners.ts` is empty), so every move plays the
animation it had in v0.57.0, the last release before the paintings. The move data is byte-for-byte v0.57.0's.
Kept from later releases: holds stay locked across turns, now resting at the hold's crowd beat with the hold fully on
(`src/data/moves/held.ts`; it froze half-way, kneeling, before). A held pair shakes instead of standing up (#196). A
throw-out goes over the nearest side (#197).

Watched in matches against a v0.57.0 copy: snap suplex, body slam, cyclone suplex and fisherman buster are the same
animation in both. Camel clutch at all three sizes, anchor armbar and a throw-out on desktop. Not watched: every
other move one by one, and tag matches.

**Next:** #206, bringing back the paintings worth keeping, one move at a time and only with the owner's pick. The
audits name the candidates. Also #198 and #199. `release/restore-moves` and `release/heads` are superseded.

## What the owner has said about this (all current)

- **Best wins, not newest.** A new painting or animation replaces an old one only if it looks better in the game.
- **Quality before features.** Show the change on every body type before shipping it.
- Questions to the owner: short, multiple choice, a few big answers. They have ADHD and are often on a phone. Do not
  ask them to choose what to work on. Too much UI is a defect.
- Release verified work without asking. The career has no end: manager stories are chapters.
- Art is painted (Gemini in Pillowfort, which only paints), never drawn in code. Men and women never fight each other.

## Reported defects

- #196 held men stood up during the struggle: fixed in 0.68.0.
- #197 a throw-out walked to the far side: fixed in 0.68.0.
- #198 men change size between pictures and get cut off. The walking sprites draw lean and giant at about the same
  height; the paintings draw a giant much bigger. Painted gear also differs from the walking sprite's.
- #199 Irish whip is awkward and heads sit wrong.
- Scattered body parts and things moving across the screen: gone with the paintings in 0.68.0 (not seen since in
  the filmed matches). The move-vote page that showed them is removed (0.70.0).

## Move votes (removed in 0.70.0, owner's request)

The votes that came in: snap suplex, fisherman buster and cyclone suplex, "both bad" on all four bodies. The suplex
family is first in line for the move tree (#210). The move tree page replaces the vote page.

## State

- `main` is 0.71.x. Every merge bumps `package.json` and gets a tag. CI (`.github/workflows/check.yml`) rejects
  `dist/` changes unless the branch starts with `release/` or `batch/`, then runs `pnpm check`.
- **The phone copy** is a private claude.ai page that only Claude can update. It holds the latest release.
- Work is one issue per item; [#8](https://github.com/JoshCLWren/suplex-saga/issues/8) is the index.
- **Pull requests open:** duet's #193 (title-shot path), #195 (injuries carry over), #200 (phone test), #202 (Round
  text), and the parked art PRs #190 and #192 (#206). Judge each on quality and fit with the design, not its author
  (owner, December 26).
- **Branches:** `art/two-man-suplex-test` (all painted source art), `release/heads` and `release/restore-moves`
  (superseded), `archive/*`. The 3D trial is closed: tag `archive/trial-3d` only (owner, December 26: "a failure").
- **Art orders:** Pillowfort project "Suplex Saga", from the owner's Firefox (share it with `~/.local/bin/ff-tab`).
  Orders are in `docs/guides/*_order.txt`. **Never press Publish, Update or Unpublish** there.

## #280 shared Blender prerequisite (December 27)

On `codex/shared-280`, set `setup.ring` to `corner` and use the pad and rope rules in
`tools/blender/README.md`. The standing fixture renders and survives save/reopen. All 12 existing
moves matched both replay and pose baselines. The diving family and splash remain open under #280.
