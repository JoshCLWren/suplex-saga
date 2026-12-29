# Handoff: Suplex Saga

Written December 29, 11:49 am Central, by Claude as it ran low on usage. Whoever reads this next is not Claude.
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
| Drag elbows, knees, head, chest | Works (0.110.1, Capy): grab the elbow, knee, head or chest dot. Elbow/knee drags turn the bend; head/chest drags turn or bend the body. |
| Face up / Face down / Standing buttons | Works (0.110.1, Capy): a button for each wrestler at the current step. Arms and legs straighten; planted feet stay put; a step is added if needed. |
| Front and side views together | Not on `main`. Dot's branch |
| Hands stick to a body part and follow it | Not on `main`. Dot's `editor-sticky-targets` |
| Retime, add and delete steps | Works |
| Drop a GIF in and get a drafted move (#626) | Not built |
| Big wrestlers, few buttons | Not done; the screen is still crowded |

**Do next:** Dot's `dot/editor-integration` pull request (#631) still carries the missing rows (front and side views
together, hands that stick to a body part) and its own copy of the pose buttons and direct dragging. Sync it with
`main` and keep one. Capy posed the body slam `impact` in Chrome at 1280×800 with the real roster models (0.110.1):
attacker Standing, defender Face up, dragged both elbows, knees, head and chest, Face down and Undo, and Export JSON
validated with no page errors. The editor was also checked at 844×390; at 390×844 the controls still overflow the
fixed viewport (the tool is desktop-first).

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
- 19 moves were copied from the old animations by Agentastic; they pass the checker, nobody has looked at them.
  Its German suplex lost some named grips (see `docs/editor-local-results.md` on `dot/local-checks-agy`).
- Five moves have clip setups but no animation: leg drop, running big boot, sidewalk slam, stomp, superkick.
- Freebuff and agy findings are on `dot/local-*` branches; not all have been acted on.
- `career` playtest was flaky once on a slow machine.
- Other old open pull requests (Blender strikes, faces, match stage) predate the editor work.
- Disk `/` was 90% full: `/mnt/extra/josh/local-factory/gc.sh`.
