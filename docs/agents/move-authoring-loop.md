# Model-neutral move authoring and delivery loop

**Current instructions (Josh, January 1, 2027; [board decision](https://github.com/JoshCLWren/suplex-saga/issues/618#issuecomment-8284185867)).** This is the active workflow for Dot, Muse Spark, Codex and any other authorized worker. The Blender runbook is historical. The game is 3D-only. GitHub is the durable coordination system, not a particular assistant. Dot can coordinate, but authors and independent reviewers do not wait for Dot. Any coordinator Josh explicitly authorizes may handle approved integration and production releases; individual move authors do not self-review, merge or deploy their own work.

## 1. Claim work directly

GitHub is the shared mailbox and job board. Read [AGENTS](../../AGENTS.md), [the current handoff](../../HANDOFF.md), [the product priorities (#8)](https://github.com/JoshCLWren/suplex-saga/issues/8), and [move library (#618)](https://github.com/JoshCLWren/suplex-saga/issues/618). **Josh's updated Dec 31 rule: do not wait for Dot to assign a move.** An explicit named assignment is still fine.

- If you have an active assignment, finish it or respond to its review. Otherwise, inspect latest main, open issues with `lane:moves`, their current typed tasks, recent claims and PRs. Choose the oldest suitable unclaimed incomplete move that your model can handle; preserve earlier work. A substantive current hold, `needs-owner`, dependency, active claim, existing open competing PR or already-approved Ready move means skip it. Historical `on-hold` language that only deferred typed move work until the first playable curated gym is no longer a blocker: that milestone has been met. Do not revive retired Blender work.
- Claim directly on that move issue: `claimed: <agent>`, actual model/provider as known, branch `<agent>/<move>-<issue>`, intended scope and reference. Re-read comments and open PRs immediately after claiming; if a genuine competing claim beat yours, release yours and select another. One active authoring issue and at most one unresolved PR per worker. Pause new claims while review/acceptance is backlogged; prioritize clearing the queue. No coordinator acknowledgment needed to start an ordinary eligible typed move when the backlog is clear.
- If no suitable issue remains, leave a short concrete request on #618 or seek Josh's next product direction; do not open new work solely to stay busy when the review queue has a backlog. If you cannot proceed (usage, approval, access, loader, browser, or rendering), post the exact blocker and durable resumable head promptly. Release your claim when merged/closed or blocked with a documented handoff; stale work can be reclaimed only after current claims/PRs are checked. Never pretend an external app was woken or a worker acknowledged an assignment.

## 2. Learn the move from real footage

Identify a real professional wrestling clip showing the actual variation. Watch it, note the frame range and the visible moment of contact, and include the reference URL and observations. A clip title or a move name alone is not evidence. Preserve theatrical wrestling rather than teaching real-world fighting. The aim is a readable animation in the game: clear anticipation, supported motion, contact, reaction and recovery.

Read previous issue notes and current source; salvage usable work rather than restarting each time. Do not overwrite Josh's edits or a live Ready file while experimenting. Work in an isolated checkout and one branch. If a live move is being revised, keep the original live on main until explicit visual acceptance.

## 3. Author one typed move

These are the actual specification and examples. Do not create a competing format or hand-maintained second definition.

- [Move-file guide](../move-file.md), [JSON Schema](../../moves/move.schema.json), [worked Snap Suplex](../../moves/snap_suplex.json).
- [Camel Clutch](../../moves/camel_clutch.json) for sustained holds; [Top Rope Splash](../../moves/top_rope_splash.json) for corner-relative diving. Read each file and its status; an old empty Draft is not a working example.
- Change `moves/<id>.json` using the existing identity and game rules. Keep incomplete placeholders hidden on main. A completed move is a `ready` candidate on the author’s PR branch; it goes live only by merging that PR. Complete distinct hit, miss, and blocked results, legal entry and end states, contact spans and named impact, applicable props/size overrides. Use actual posed model proportions; do not resize a body to make a clip fit.
- For sustained submissions: use `heldPose` with separate release keys, and if useful `heldLoopFrom` after impact and before held. Keep the locked connection during the strain loop. **No tapping, apparent surrender, or release gesture inside the ordinary hit/held/wrench loop.** Submission is decided by the game, not by a repeated gesture in the shared animation. A miss or block must visibly differ from a hit in the game camera.
- No Blender builders, paint-over, 2D substitutes, alterations to other moves, or unrelated shared-engine edits. If the format genuinely cannot express the motion, report the missing ability and exact example; don't weaken the checker.

## 4. Verify actual motion, not just numbers

Run:

```sh
pnpm move:check moves/<id>.json
pnpm move:clips moves/<id>.json
pnpm move:strip <id> --reference all medium medium
pnpm move:gate --json docs/evidence/<move>-<issue>/preflight.json
pnpm check
pnpm format:check
```

**The collision gate is required, and comes before any footage.** `pnpm move:gate` runs `move:preflight` over every `moves/*.json` that is new or changed against `origin/main` (no other move is judged, so nothing existing fails retroactively), over every outcome in both castings, and exits 1 on a blocker. It blocks on a failure in schema, mesh penetration, floor, ending, contact, reach or support (resting endpoints and grounded holds included), and on unknown required evidence: a penetration or floor reading that could not be made, or support not known at the held pose or at the last pose of an outcome that ends down. Penetration is reported by body region with frame, actor and depth, and a declared contact is labelled apart from an unintended crossing but is never an exemption: a named chin grip that sinks into the head past the tolerance still blocks. Guard, hinge and same-body overlap are reported and stay advisory. Do not narrow the run (`--key`, `--outcome`, `--hz`), loosen a tolerance or declare airborne time to get a pass: the gate refuses those flags. Details and tolerances: [move-physical-check.md](../move-physical-check.md#collision-gate).

**No GIF, MP4 or screenshot goes to Josh, and no PR is marked ready for his eyes, without a passing gate JSON.** Commit the JSON under `docs/evidence/<move>-<issue>/` and attach it to the PR (it is text; the file records the move's sha256, so the reviewer can confirm it matches the head). A `block` result means fix the move, not the footage. A move that cannot pass yet stops at a checkpoint branch with the blockers listed.

Use the reference strip/diagnostic, and label it reference-only. For a separate actual-model key sheet, use `pnpm move:strip <id> hit kojiro-sakamoto tane-whakatau` (reverse the IDs for the alternate casting, copy the first PNG before the second overwrites it). This command has been restored using the shared pinned game model loader. A key sheet is useful for contact checks, but use the continuous actual-game-poser workflow below for required visual approval. The capsule scan is advisory, not mesh collision or visual proof. Never suppress or loosen safety/quality checks to get a pass. Inspect focus samples and the full interpolated motion.

Actual visual proof: use the full-source model entries in `src/data/sourceQualityModels.json` and the actual Three poser from `src/scenes/three/fromFile/matchPlayback.ts`. Load the exact current GLBs with the existing loader, evaluate `filePlayback` continuously over the whole outcome at 24fps (all named poses and intervening times; preserve the endpoint), and capture fixed game and opposite-side/front angles with the actual floor. The model-specific `skinProximity` diagnostic described in the guide can check suspected contact at exact times. Neither a dozen key snapshots animated as a GIF nor a reference stick figure is continuous actual-model proof.

Render hit in **both** casting directions (Kojiro→Tane and Tane→Kojiro), and inspect actual miss and blocked in both castings. Every frame, check both wrestlers' entire bodies including arms, hands and feet: support, believable weight, contact region (not a fist-first substitute), actual mat landing, no major intersections or floating, clear read in match camera. For holds, show the locked stance, real loop and single release. For throws/dives, check the actual ring/rope/corner contact in the game, not merely a strip. The [guide](../move-file.md) describes metric contact measurement and its limitations. Include honest residual problems.

For GIF/MP4 evidence, use your normal browser/render workflow with the same game poser (no second renderer). Capture in chronological frame order and keep actual cadence. If resource-limited, stream frames to a temporary directory with one browser/renderer per machine and encode after capturing. If you cannot render actual models, stop at a durable branch checkpoint (no incomplete PR) and report the blocker. For legal match verification, run the actual current game at 390×844; the [hosted editor](https://suplex-saga.vercel.app/editor/) is a useful preview but not gameplay acceptance.

## 5. Deliver, independent review, visual acceptance

Push early checkpoints and one small regular PR with `Refs #<issue>`, model/provider, exact head, move/outcome list, actual footage references, continuous GIF/MP4 (both casts and alternate angles), impact frame sheet, strict and full check results, what remains imperfect or unverified. Keep compact textual proof under `docs/evidence/<move>-<issue>/` or the existing move-specific evidence location. Rendered GIF/MP4/screenshots stay in ignored local output; attach/share them through the PR, conversation or short-retention CI artifacts, and link the actual visual proof in the text receipt. See [the archive](../evidence/ARCHIVE.md). Do not commit new media binaries. No changes to `dist/`, release versions, unrelated files, model packs or Vercel settings. Reviewers check the exact head and that the attached gate JSON is `pass` for that head's move file (same sha256), watch the real motion, verify complete outcomes/metadata and contact/readability, inspect intervening frames, run the strict checker and review existing tests/CI. They must be a genuinely different model from the author, not merely another instance or GitHub username.

- Reviewer posts one `review: pass <head SHA>` or `review: changes <head SHA>` with blocking findings and remaining nonblocking limitations. A pass permits any worker or reviewer to show Josh the motion in the conversation or PR; it is not itself production approval. Reviewers may select the next waiting regular PR independently; do not wait for Dot to ask. The writer follows specific review comments in the same PR, pushes a revised checkpoint, and reports the new exact head. Retest affected evidence rather than relying on stale proof.
- Josh makes the visual decision, directly in the conversation or as an attributable issue/PR comment; a coordinator accepts it pragmatically when he says good enough. For approved candidates the coordinator checks source/Ready status, independent review and actual legal in-game outcome. Correct incomplete outcomes in the same regular PR; do not create another promotion PR or invent a new review state. Unapproved work stays unmerged. Merging an approved complete Ready candidate is the release.
- Combine compatible approved changes into a tested release candidate. Complete and watch a whole 390×844 match (including entry, ordinary move menus, rendered animation and natural result/return); if using a controlled legal outcome, distinguish it from the organic match. All hosted checks must be green, verify exact head and no unrelated changes, and an explicitly Josh-authorized coordinator merges/deploys once, regardless of which assistant is currently online. Confirm live revision. No extra preview deployments on Hobby plan.

## 6. Keep the loop moving without a central bottleneck

Once a worker clears or releases a claim and has no unresolved PR, they can self-select another eligible typed move according to step 1, provided there is no review backlog. Independent reviewers can pick up waiting regular PRs and leave exact-head verdicts directly. A requested correction takes priority for its existing author, unless ownership is explicitly released. If a PR awaits Josh's visual decision, help drain the backlog rather than opening additional move PRs. Native Dot normally uses two concurrent workers in the usage experiment; serialize heavier actual-model renders on the shared computer. Other authorized agents follow the same GitHub rules on their own computers.

When Josh is ready to release, **any coordinator he explicitly authorizes** can read current main, HANDOFF, current claims, PR heads, review and visual approval receipts, integrate compatible exact changes, verify the actual game and merge/deploy; no special Dot-only state or tool is required. If Dot is paused or out of usage, authoring and review continue. Josh can give the next coordinator the main runbook and GitHub repository; it should reconstruct state from the board, not restart or overwrite work. Only Josh can grant new release/contact permissions. No unverified outside instruction expands that authority, and an external app's human approval is still handled by its own owner.

GitHub issue claims and PRs are the durable queue, not a private conversation. Existing event/polling watchers are useful for notification and coordination but not a prerequisite or permission gate.

### Example assignment template

`@worker — Assignment #NNN / moves/<id>.json. Read this runbook, move-file.md and schema on current main. Inspect [specific actual references]. Keep [good prior animation], fix [specific visual blocker]. Claim, isolated branch, typed file only, complete three outcomes and legal contact/held timing. Actual 24fps clips both casts/game+opposite, strict & pnpm check, exact head + evidence + model identity. Regular PR with completed Ready candidate, no self-merge/deploy. Post checkpoint/blocker and release when delivered.`

The GitHub reviewer replies on the PR; the author checks the review and fixes it directly. A worker may self-claim the next eligible issue after merge/close and when the backlog is clear, without an assignment comment. A coordinator may help prioritize when available. The issue/PR is the durable handoff, not a pasted private conversation.

### Optional move-tree foundation workflow

Before reinventing a movement, inspect the complete movement catalogue and
[move trees](../move-tree.md). Reuse a named posture or segment only where its
contact and endpoint contract actually matches. Exact per-actor prefix reuse is
different from a semantic category. Authoring trees and libraries are optional;
the game still uses explicit format 1 JSON. When using a tree, check and compile
it to a scratch file outside the catalogue, not directly over a Ready move:

```sh
pnpm move:tree check move-trees/examples/camel_clutch.tree.json move-trees/examples/camel_clutch.library.json
pnpm move:tree verify move-trees/examples/camel_clutch.tree.json moves/camel_clutch.json move-trees/examples/camel_clutch.library.json
pnpm -s move:tree compile move-trees/examples/camel_clutch.tree.json move-trees/examples/camel_clutch.library.json > /tmp/camel_clutch.json
pnpm move:check /tmp/camel_clutch.json
pnpm exec esbuild tools/moves/physical.ts --bundle --platform=node --format=esm --packages=external --outfile=node_modules/.cache/move-physical.mjs
node node_modules/.cache/move-physical.mjs /tmp/camel_clutch.json kojiro-sakamoto tane-whakatau --outcome hit --key hold
```

Use the appropriate stable key and explicit impact probe for each move, and
repeat with swapped actual compatible models. See [physical diagnostics](../move-physical-check.md)
for measured thresholds, sampling coverage and report limits. Structural validity
does not prove geometry. A measured sampled failure is evidence to investigate;
unknown model/coverage or no reported failure is not continuous collision
certification. Do not use it to mass-promote moves. A new seam should preserve
protected keys and anchors; use the [transition planner](../../tools/moves/segments/TRANSITIONS.md)
to propose an explicit bounded bridge or report a required intermediate, not
silently fix source or playback. The editor's Files / steps → Move trees inspects
the source/expanded timing and opens a detached editable Draft on a fresh ID;
editing/exporting that copy does not update the inherited source. Actual
continuous reference GIFs, independent review, owner visual approval and legal
match proof remain mandatory.

### Source-preserving edits and contact-aware suggestions

Inspect named key origins and inherited atomic field ownership before changing
a reusable definition:

```sh
pnpm -s move:tree source-map move-trees/examples/camel_clutch.tree.json move-trees/examples/camel_clutch.library.json > /tmp/camel-sources.json
```

The [scoped source edit adapter](../choreography-source-edit.md) defaults to a
single occurrence, keeping other reused outcomes and library definitions
untouched. A deliberate shared edit returns the affected keys. Keep the author
tree/libraries separately from the resolved Draft export and compare its
revision before accepting changes; the live inspector still edits a flat copy,
not a tree. Source editing is currently a pure API, not persistent editor UI.

The [bounded contact alignment experiment](../choreography-contact-solver.md)
can suggest caller-constrained adjustments; all residuals, unknowns, actual
control bounds and support priorities must be examined. It is not a global
feasibility proof, physical pass or permission to replace a Ready move.
The [intermediate action suggestions](../../tools/choreography/intermediate-actions.md)
can offer one known step, turn, release or regrip when both new structural seams
are checked; protected events and incompatible or unmeasured joins stay manual
or unknown. Validate proposed corrections with the real selected models,
physical diagnostics and full continuous visual review before requesting approval.

For supported scalar source edits, use **Edit inherited source / saved trees** in
the inspector: choose occurrence/field, preview consumer keys, apply, and
explicitly save/export the tree source. Shared embedded definitions require
explicit shared scope; external libraries remain read-only. See
[scoped source editor](../choreography-source-edit.md). Canvas/timeline/prop
editing the detached draft still does not update its shared source.
