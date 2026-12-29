# Handoff: Suplex Saga

Written December 29, 11:49 am Central, by Claude; current integration status refreshed by Dot.
Update this file before you stop. Older notes: `docs/history/handoff-before-dec-29.md`.

## How to work with Josh

- Call him Josh. Never "the owner".
- He has ADHD and is often on his phone. Be short. Plain words. No PR or issue numbers when talking to him.
- Decisions: give 2-4 choices, your recommendation first. Do not chain questions or ask what to do next.
- It is a local toy game. **Do not add reviews, approvals, gates or other process he did not ask for.** When he says
  release, release: pull request into `main`, merge when checks pass, bump `version`, tag.
- Show, do not describe: a picture or a video (MP4 plays on his phone; GIFs often do not).
- Never call the move editor or its parts "chain".
- Before saying something is done, **use it the way he would**. On December 29 the editor passed 680 tests and he
  could not pose a wrestler with it.
- The computer is his too. If you drive Firefox, activate the window first (clicks otherwise land in his terminal),
  and give focus back.

## What he wants now

The **move editor**, so he can polish moves himself. Then the 3D game. Only 3D work.
Plan and his rulings: `docs/plan-move-editor.md`, `docs/decisions.md`, issues #617-#622 and #626.

What he asked the editor to do, and where it stands:

| Ask | State on `main` (0.110.1) |
|---|---|
| Stop anywhere on the timeline and drag a wrestler | Works: hands, feet, hips; a step is made if needed |
| Rotate a wrestler without typing degrees | Works: the round arrow grip; "also turns later steps" box |
| Drag elbows, knees, head, chest | Works on `main` (0.110.1): grab the elbow, knee, head or chest dot in either view |
| Face up / Face down / Standing buttons | Works on `main` (0.110.1): a button for each wrestler at the current step; Standing keeps planted feet put (0.110.1 fixes foot-slide validation and arm self-overlap) |
| Front and side views together | Works on `main` (0.110.1), both draggable |
| Hands stick to a body part and follow it | Works on `main` (0.110.1): body-relative hand/foot drops and visible target labels, follow when the target moves |
| Retime, add and delete steps | Works |
| Drop a GIF in and get a drafted move (#626) | Reference pane, export/import and private local agent inbox integrated; hosted service not wired |
| Big wrestlers, few buttons | Not done; the screen is still crowded |

**Do next:** the [editor integration](https://github.com/JoshCLWren/suplex-saga/pull/631) merged into main at `b1ad1784`; the game/editor follow-up (sound, props, import recovery) merged at `20e996eb`; release 0.110.1 adds the quick pose preset fixes on top. Capy posed the body slam `impact` in real Chrome at 1280×800 with the real roster models on the dual-view editor: Standing + Face up, dragged both elbows, knees, head and chest, Face down and Undo, Export JSON validated, no page errors; `tools/move-editor/acceptance/quick-presets.mjs` passes. The next follow-up pull request from `dot/editor-integration` targets main when its checks pass. Actual real-model checks in `docs/editor-local-checks.md` remain partly unverified (only this body slam pose was checked at 1280×800; the controls overflow at 390×844); do not claim actual roster quality from reference rigs.

## Dot integration evidence

Prior exact code checkpoint `1aed6d4a`, subsequently synced main to `55b90b31` and retargeted via `26a1959a` (CI green for main 167f12c0). All 703 tests passed, pinned formatting passed, synthetic Chromium exercised both view axes, body controls, rotation cancellation/undo, six pose presets, import/corrupt-history recovery and exported file playback. Latest main documentation/scripts `ae119d62` synced at `2e046149` without replacing reviewed source. Sticky lane `d2ec941f` independently [approved by Sol](https://github.com/JoshCLWren/suplex-saga/issues/619#issuecomment-8194657499) and merged as `6a1a1978`. All 707 tests across 125 files passed and pinned Prettier passed all 39 changed code paths relative to main. The exact six sticky-lane code blobs are the only code changes since the previous reviewed integration; no dist/package or background-agent files differ from main. Review receipts: timeline [Terra](https://github.com/JoshCLWren/suplex-saga/issues/619#issuecomment-8193968467), rotation [Terra](https://github.com/JoshCLWren/suplex-saga/issues/619#issuecomment-8194307981), import [Sol](https://github.com/JoshCLWren/suplex-saga/issues/620#issuecomment-8194138044), presets [Terra](https://github.com/JoshCLWren/suplex-saga/issues/619#issuecomment-8194199374), direct body [Sol](https://github.com/JoshCLWren/suplex-saga/issues/619#issuecomment-8194250653), dual views [Sol](https://github.com/JoshCLWren/suplex-saga/issues/619#issuecomment-8194298675). All 92 production move files remain drafts intentionally; Ready fixture playback verified, actual Josh-polished old and new moves still need verification. Combined synthetic browser passed sticky drops and following moving body targets in both panes, independent undo of attachment and target movement, plus previous regressions. No new version or dist built by Dot in this sync.

## Game move-file acceptance follow-up

Verified against the landed editor: game loader read all 92 bundled JSON move files with zero invalid/rejected records. All 92 are drafts by design; drafts are hidden from matches and a Ready move imported through the normal game UI is selectable and played through the file poser. An imported draft can replace a Ready move of the same ID only after explicit confirmation. Remove an import to reveal its bundled version, or remove a unique import entirely; invalid JSON or missing outcomes leave the previous Ready intact. Older asynchronous reads cannot overwrite newer imports or resurrect removed ones. Synthetic reference pair playback covered all three outcomes; a complete 390×844 phone reference match finished 12 turns with 972 actual file-renderer frames. Real roster art, real physical iPhone behavior and Josh's actual polished existing/new moves remain unverified. Do not auto-promote production moves to Ready.

Sound lane `b0d894e4` (Astra, independent [Terra pass](https://github.com/JoshCLWren/suplex-saga/issues/618#issuecomment-8195003973)) merged at `e61d77fc`: authored hit/miss/block cue survives actual one-shot impact dispatch; no damage on whiffs, legacy/null cue fallback kept. Existing sounds only; rope uses a softened lower-pitch hit and whoosh the existing miss cue. No asset, visual height, animation or category rewrite. Full approved lane 719 tests/126 files passed.

Props lane `60284163` independently [approved by Sol](https://github.com/JoshCLWren/suplex-saga/issues/618#issuecomment-8195038281) and merged at `76ce67c1`. Editor and game share the authored prop sampler and art: same grip (left/right/both), chest-relative orientation, named time span and teardown. Actual Chromium pairScene pixel checks with reference bodies independently showed no prop before/after the span, visible prop during hit, miss and block and correct rewind; focused 14 tests (including rotation and disposal), author full suite 708 passed. No new art or legacy fallback. Actual props on painted roster and whole real match remain local. Import recovery lane `c4f084a1` independently [approved by Sol](https://github.com/JoshCLWren/suplex-saga/issues/618#issuecomment-8195120636) and merged at `c6f98725`: confirmation for effective Ready (bundled or imported), recoverable removal, stale-read generation protection, corrupt/damaged rows retained. Chromium file chooser confirmed deny/accept/Remove/reload and delayed reads. Actual local reference phone career ran 7 turns / 798 file-renderer frames and 92 bundled loaded / zero invalid. Author 712 tests passed. No auto-promotion, history pruning, or asset changes.

Final combined exact source `c6f98725`: 128 files/725 tests, pinned Prettier all 21 changed code paths, full synthetic editor regression (drag, rotation, both panes, sticky, import, history and Ready), and actual reference pairScene props all outcomes/spans/rewind passed. Main base `b1ad1784` unchanged. Keep every saved version per Josh's plan. Do not add a 40-version cap or silently prune history; recover corrupt entries without deleting them. Import persistence is not permission to discard or publish draft edits. No actual-model release claim, version bump or dist regeneration by this branch.

## His feedback to remember

- "This is genuinely hard to use." Dots that vanish between steps, pinned limbs, typed degrees and many views all
  hurt. Prefer direct grabbing and one-click poses.
- His body slam: the taker goes head down in front of the lifter, then tips over flat onto his back, face up, head by
  the lifter's feet, with no half twist. Legs stiff like a plank. Wrestlers help each other ("post"); only a knocked
  out man is dead weight.

## The editor

- Running: http://127.0.0.1:8010/file-editor, user unit `move-editor`, folder `../suplex-saga-editor-live`
  (branch `dot/owner-timeline`, which is now part of `main`). To update it:
  `cd ../suplex-saga-editor-live && git fetch && git checkout -B live origin/main && systemctl --user restart move-editor`,
  then F5. `pnpm build` is not needed; the server bundles.
- Code: `tools/moves/editor*.ts`, page `tools/move-editor/file-editor.{html,css}`, server
  `tools/move-editor/serve.mjs`. Posing: `src/scenes/three/fromFile/`. Format and checker: `src/data/moveFile/`,
  guide `docs/move-file.md`, moves in `moves/*.json`.
- A man's body turn is three numbers: `facing`, `pitch`, `roll`. Changing two between steps looks like a twist.
- **His drafts live in the browser** (IndexedDB, per port). A saved draft hides changes to `moves/*.json` until he
  clicks "Open bundled version" (shown after F5). To fix his draft and keep his timing: Export JSON (lands in
  `/mnt/bigdata/downloads`), edit, load with Open JSON. Export and Ready refuse a draft that breaks a rule.
- Commands: `pnpm check`, `pnpm format:check`, `pnpm move:check`, `pnpm move:strip <id>`,
  `pnpm move:from-clip <id> [--compare]`, `pnpm dev` (game on http://127.0.0.1:8000).

## Agents running without anyone

Read `docs/agents/background-agents.md`. Short version: `suplex` (status), `suplex stop`, `suplex start`,
`suplex watch freebuff|agentastic`, `suplex help`. Dot is prodded every 10-15 minutes; Agentastic (no sandbox, Josh's
choice) and Freebuff loop; all stop after 12 hours, so about 10 tonight. Capy was given one job by hand. agy is out of
free usage until about January 1. Mistral Vibe needs a paid plan; the gemini CLI is dead.

## Unchecked

- Nobody has played a match on `main` 0.110.0, or looked at a hosted copy.
- 19 old-animation extractions were audited; 17 integrated with raw poses and authored contact/key names preserved, two parked for incompatible timeline landmarks. See `docs/extraction-integrity-618.md`. Actual model appearance still needs review.
- Five moves have clip setups but no animation: leg drop, running big boot, sidewalk slam, stomp, superkick.
- Freebuff/agy findings acted on through the reviewed lanes below; Agentastic's additional test-only audit remains separate.
- `career` playtest was flaky once on a slow machine.
- Other old open pull requests (Blender strikes, faces, match stage) predate the editor work.
- Disk `/` was 90% full: `/mnt/extra/josh/local-factory/gc.sh`.
