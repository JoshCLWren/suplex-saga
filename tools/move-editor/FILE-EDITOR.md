# Move file editor

Run `pnpm editor` and open `http://127.0.0.1:8001/`, or use the deployed editor at [suplex-saga.vercel.app/editor/](https://suplex-saga.vercel.app/editor/). The deployed editor uses the same typed move files and roster assets as the game. Drafts and version history are saved in this browser, not synchronized between devices. Ready saves locally; export JSON and give it to your agent for release. Reference clips stay local; use Export draft request and import the returned JSON. Private loopback inbox queues are only available in the local editor server. Choose a move from the list discovered in `moves/*.json` (schema excluded), or **Files / steps → Open JSON**.
Choose the roster pair and outcome. The editor renders each scrub time through the game's file poser.

## Pose and review

- Two views show the same move, time and edits. Select a view's label, then choose Front, Side, Top, Behind lifter,
  Orbit or Match camera. Behind lifter is a three-quarter view; Front and Side look slightly down so the grid shows.
  Orbit by dragging empty canvas.
- Drag either body or its small dots from either view. The camera plane determines the two axes of the drag; change
  views to edit depth. Dots have hover labels; overlapping ones can still be picked. Rings mark locked anchors.
  Moving an anchored hand or foot releases it; dropping onto a body can attach it. Undo restores each complete edit.
- **Fine pose:** choose the turn channel or drag in Turn body / palm mode; set fingers to open, grip or fist, change
  the head's gaze, blend a fix into the nearby poses, or use the quick standing/face-up/face-down buttons for either
  man. The size correction controls support one size pairing without editing every other pairing.
- **Scene:** show/hide the ring (including ropes and active corner pad), ghost the previous/next key or the pose
  before the last edit, see authored props in hand, and see capsule-based clipping warnings and red highlights.
  These are estimates using measured body thickness where available, not proof of mesh clearance.
- Play/Pause and speed (0.5×, 1×, 0.25×) are independent controls. Playback loops; named ticks select or retime
  the keys. Drag a named tick to change its time. In **Files / steps**, use Add step here, Delete step or Set impact.
  Contact and prop span references are maintained when steps are deleted or move pieces are assembled. Use the
  contact form described below for additional grip, press or support rules. In **Files / steps → Step name and easing**,
  rename the selected step or choose how the wrestlers travel into it (the first step has no incoming motion). Apply
  commits both fields as one edit and updates all named references in that outcome; other outcomes, timing and body
  poses stay unchanged.

## Contact span rules

In **Scene → Contact spans**, choose the outcome in the main editor and select **New contact**, or pick an existing contact by its ID. A contact is an additional grip, press or support _rule_ for one actor/body part against the mat, a body part of either wrestler, or a named ring part. Body/ring offsets are optional adjustments in metres (zero by default). Select the named first and last poses; a span may consist of one pose, but may not run backwards. Use Add/Save contact or Delete contact. Each change is one draft revision and Undo restores the previous version. Different outcomes have independent spans.

A contact rule does not move a hand or foot, infer a new sticky grip, or replace the authored targets. Pose the actual limb separately. Ready still validates the entire move with the normal checker.

Unsubmitted contact and prop fields survive other edits to the same move and outcome, including timeline changes. They are not saved until you choose Add/Save. If a referenced key disappears, choose another; if the underlying saved span changes, Reset form is required before saving or deleting it. Switching the selected span asks before discarding pending fields; switching moves or outcomes discards them with a warning.

## Outcome metadata

In **Files / steps → Outcome metadata**, choose the result’s held pose (or play straight through), impact pose and sound, and each wrestler’s end position. Changes are separate undoable draft edits; a held pose must have release steps after it. Clearing the held pose allows deleting that step, but a hold move still needs a held pose before Ready or export. Only miss and blocked results can clear impact; a hit must have one. These fields describe timing and match state, not the actual body pose.

## New moves and files

Open **Files / steps → Move rules** to edit the existing move display name, category and match rules without changing the stable ID or pose data. Apply saves a Draft; invalid rule combinations can be corrected in the editor but must pass strict validation before Ready.

For an existing named Draft without a hit (for example an unposed catalogue entry), select it and choose **Start hit**.
Choose a source move and a single pose. This copies only the selected starting pose and its size corrections;
the original ID, name, category and rules stay in place. Add steps, pose the motion, set its impact and actual
endings, and add any holds, contacts or props yourself. The seed is deliberately incomplete; export and Ready
still use strict checking. Cancel leaves the move alone, and Undo brings back its previous empty state.

Use **Files / steps → New move** to start from a copy, pieces of other moves or the pose library, with the rules
form pre-filled from a similar move. Miss and block drafts can be generated from the hit. Do not confuse a plausible
draft with a visually verified move.

Edits autosave locally as drafts; the browser's IndexedDB version store keeps saved history without pruning. Each tab saves against the exact latest revision it opened or saved. If another tab saved the same move, your stale edit cannot replace it or queue Ready. Use Recover to download the unsaved snapshot, then reselect the move and apply changes to its latest saved version. Other move IDs remain independent. Wait
for the save receipt before closing. If a save fails, use **Recover** to retry or download the exact unsaved snapshot. Recovery survives switching moves while the page is open; leaving warns before memory-only work can be lost. A rule-broken but structurally editable Draft can reopen with warnings; unsafe
or unreadable saved revisions are preserved and not restored. When a local saved move differs from its bundled
file, the editor reopens the local revision and offers **Open bundled version** without erasing history. Use Restore
version to reopen an older usable revision as a draft. If a slow Open JSON read is superseded by a newer file or move selection, its result is discarded without opening or saving it. Export validates the move file and preserves its current
status. **Files / steps → Download draft backup** saves an exact, structurally editable Draft (including failed move rules) as `.draft-backup.json` for reopening with Open JSON. It is not game-ready and does not alter the saved history, skip Export checks, or queue a release; check the browser download before clearing local storage. **Ready** explicitly marks and saves the validated version locally, then the loopback editor queues the exact saved snapshot for local release review. The receipt does not mean the move was published, approved or released. The hosted/LAN editor saves only and offers manual export. See [Ready handoff](../../docs/editor-ready-handoff.md), then export Ready JSON and open the game at `/?move-import=1` and use its Import Move button to test it.

**Scene → Reference clip** opens the GIF/video reference pane and local draft request controls; see
[Draft a move from a reference clip](../../docs/editor-clip-drafting.md). No external inference service is invoked.

## What is still local

The file editor uses the local game roster packs and the same CDN loader as the game. `pnpm editor:hosted` still
packages the old Blender-sheet tool, not the new file editor. The file editor's typed version and clip store interfaces
have local implementations; the private hosted page/store/agent connection and publishing are not wired here.

The compact workspace keeps the simultaneous views and timeline visible and puts secondary controls behind
disclosures. Synthetic browser checks passed at desktop and phone viewport sizes, including 1280 × 800 and 390 × 844,
but they used reference rigs. Actual roster assets are not in the repository. Josh must still check the real men,
their grips, contacts, full motion and viewport on his device before release.

Framing uses a full-result envelope measured against CPU-skinned mesh vertices, including head and gear, at the keys
and intermediate poses. The current rendered pose expands it when necessary; move/roster/outcome changes rebuild it,
and resizing recomputes aspect. Synthetic skinned-rig long-lift verification passed at 1280 × 800 across all five
views tested and resize. See [local checks](../../docs/editor-local-checks.md) for the actual roster and
phone acceptance still needed.

## Held prop spans and angles

In **Scene → Held prop spans**, select an outcome and **New prop**, or choose an existing prop ID. Select an existing game item (or a prop already in the file), the holder, hand and inclusive start/end pose names. To author orientation, choose a named pose inside the span and add an angle. The forward/up/right components are directions in the holder’s chest axes, not positions; no angle defaults to up. Remove or change out-of-range angles when shrinking a span. Add/Save prop commits the span and all of its angles as one draft revision; Delete and Undo also use version history. Props use the existing shared editor/game visual, or a generic marker when no art exists. No inventory, damage, sticky grip or body pose is changed by placing a visual prop.
