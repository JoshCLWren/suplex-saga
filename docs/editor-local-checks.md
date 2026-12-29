# Editor integration: local acceptance (#621)

Integration branch: `dot/editor-integration`. No release from this branch. Source tests do **not** establish the actual roster's appearance or contact quality.

## Actual roster, camera and game playback

On Josh's machine, use a separate checkout with the ignored/private model packs copied from the working game setup (not committed). Node 22+, pnpm 10.15.0, Chrome, network to the game CDN. Verify assets/3d/packs and assets/3d/match/wrestler.glb actually exist. Don't overwrite any local work.

```sh
git fetch origin
git worktree add -b local/editor-acceptance ../editor-acceptance origin/dot/editor-integration
cd ../editor-acceptance
pnpm install --frozen-lockfile
pnpm editor
```

Open http://127.0.0.1:8001/file-editor. At 1280x800, then phone width, test two actual roster pairs (including small/huge); select a move, orbit and each fixed view, all key and intermediate poses, drag limbs and hips, pinned feet/grip release, turn/blend, separate speed and play loop. Drag a named key, set impact, undo, select Ready, reload and restore an older revision; export checks both draft and ready. Do not clear site data. Export a JSON backup. If local saving fails, use Recover to retry or download the exact unsaved snapshot before leaving; an unload warning protects memory-only work but cannot guarantee a save if the tab is closed. The failure/retry path is already covered in reference-browser tests.

## Actual wrestler direct manipulation and quick poses (pending current-lane acceptance)

The editor and game follow-ups, including the compact workspace and reference requests, are merged into main at `99235911` (764 tests green; earlier merges `b1ad1784`, `20e996eb`, `c13806d2`, `469b0b5c` and `492274c1`). Capy then released 0.110.1 in the repository at `39ab772e`, followed by reviewed weapon authoring and failed-save recovery main `ba6cebc` and contact/prop form retention main `fd7125ec` (772 hosted checks); including real-model body-slam quick-pose/drag verification at 1280×800 and visible buttons at 390×844 and 844×390. This is partial actual-model evidence, not a complete match or physical-device verification. Stand-in browser checks passed; hosted publication was not verified. After updating the live editor, run the same local checkout and `pnpm editor` command above (fetch and use the current integration head; do not reuse an older build). In Chrome open `http://127.0.0.1:8001/file-editor` at 1280×800, then 390×844. Record the exact tested head (`git rev-parse HEAD`), selected roster pair, move, view, key/time and observed result, with screenshots or video. The new controls need real-model acceptance rather than placeholder geometry:

- Verify the compact workspace on both dimensions: reference stage gained about 53% desktop and 23% phone height, but actual wrestler readability and usable hit targets on the real roster need visual confirmation. Open each secondary control disclosure, then return focus to the stage.
- Show both views at once. Drag elbows, knees, chest and head directly on each man from **each** view, including Side and three-quarter Behind lifter; compare their matching key and neighbouring poses in the other view. Verify no wrong-side changes, jumps, clipped hands/head, impossible joints, or newly floating feet. Repeat with a turned wrestler (facing 90°) and verify rotations follow the intended visible axis.
- With different actual wrestler sizes selected, insert a step in an eased transition; scrub either side and compare to the original movement before dragging. Turn an overridden-size wrestler from both views; inspect its feet and hand targets relative to the actual other wrestler, and use each quick pose on both small and huge models. The numeric size/rotation/easing cases already passed reference tests; the remaining check is visible contact, depth and body alignment on the real rig.
- At an intermediate time, drag then cancel. No unintended key, pose or history entry remains. Commit a drag at another intermediate time, scrub, undo, redo if offered, save/reload: the actual model must visibly return to the expected pose and contact. Inspect whole bodies and feet/grips across neighbouring keys, not merely their destinations.
- Drop a hand or foot onto either wrestler in both panes and verify the target label, body-relative attachment and actual model contact as the target moves; undo both the attachment and the later motion. Use each quick pose button on a representative actual wrestler in each view. Compare the intended physical stance and limbs, verify actual soles/torso meet the mat and elbows/knees straighten; presets replace only the chosen man’s limb anchors, while another man’s authored body targets stay attached and may visibly follow. Inspect dependent grips/contact rules before marking Ready, and check undo and reload, including different-sized wrestlers. Confirm the buttons remain accessible on a phone without obscuring the stage or timeline.
- After the local/hosted clip workflow has produced a draft, inspect it with the actual wrestlers against the supplied reference, correct contacts/limb movement and verify it through every named key and outcome. The full private queue → offline CLI → blind-agent Draft → Load local result → exact export/Undo/reload succeeded with synthetic frames. The 19-key hit draft was recognisable but depth/contact and recoil differed from its 28-frame reference. Inspect a second angle and the real roster; do not confuse request delivery with a visually good move.
- Create a contact rule in Scene → Contact spans for a representative actual grip and support; pose the limb separately and inspect the chosen actor/body part and target through both named endpoints. Undo and confirm the visual pose/contact is unchanged except for the authored rule. The form and metadata constraints are already source/browser verified.
- Open Scene → Held props on an actual weapon move. Add or edit a named span, choose the wrestler, hand and item, and add two named orientation angles. Scrub both panes and confirm the weapon follows the actual hand and chest axes, never appears outside its span or in the wrong outcome, and that fingers and weapon art align on both views. Undo and reload the authored span. The metadata/form, angle interpolation and synthetic before/after rendering are already verified.
- Check real head/hand controls, measured surface contacts, red overlap warnings and camera framing during lifts in both views. Actual model geometry is required to distinguish real clipping from ordinary bind-pose intersections; a synthetic rig pass does not suffice.

Do not declare these passed until the real model check has been observed and recorded. The reviewed Agentastic coverage lanes add model-free drag, menu, checker and pose-math guards; reference browser also verified head/hand detail edits on a rule-invalid editable Draft without relaxing strict Ready/export. Passing these does not replace model/viewport checks.

The latest reference game test loaded all 92 bundled drafts with zero invalid files (25 posed hit results, 67 empty draft files), rendered all three fixture outcomes and completed a 390×844 match (14 turns / 1122 actual file-renderer frames). Empty drafts are not bad-load errors and are not match moves. This does not certify actual model appearance or phone hardware. For real verification, keep the production drafts unchanged until Josh polishes them; ready/export/import one existing and one new move, verify both can be selected, then watch them through hit, miss and block. Verify the authored impact sound triggers once for each result using existing game cues, no damage on a miss/block. Test an actual weapon move using the real roster: before/after the named span the prop disappears, during it the prop follows the chosen grip and chest-relative orientation; inspect both hands and all three outcomes. Reference Chromium pairScene already showed visible pixels during the span only, including rewind, but did not verify real painted hands or weapon art. With a real polished move, confirm that imports restore the earlier imported version when removed (then the bundle if any) and the resulting Ready version is selectable in the actual match. The consent, stale-tab refusal, corrupt-storage backup/reset and reload history cases are independently checked in reference browser tests; do not repeat them as real-model acceptance. The reference phone career retest exercising import recovery completed seven turns and 798 real file-renderer frames. Do not auto-promote or silently remove browser drafts/versions.

## Extract / compare real clips

Use the [actual extraction audit](extraction-integrity-618.md) before re-extracting. Seventeen real sampled clips are integrated with authored names restored; no need to re-extract them blindly. Five clips are absent from the supplied real GLB: leg_drop, running_big_boot, sidewalk_slam, stomp, superkick. Export both A/B clips from the reviewed Blender moves first. Camel Clutch intentionally remains the restored pre-extraction placeholder: the actual 4.4-second extracted clip has head targets. Do not replace camel_clutch or top_rope_splash until Josh has mapped their old named landmarks to the substantially different new timelines; visual verification, not elapsed-time scaling, decides the correct correspondences. Preserve Josh’s intentional 4.30-second body slam. Quick Jabs contains one authored jab despite its plural name, and Kneeling Side Slam has an authored crouch/name discrepancy: assess them on the actual roster during Josh’s draft polish, rather than guessing a repair or changing the name. In German Suplex, inspect actual shoulder-to-mat contact and timing at 1.1–1.233s and reported ankle twist. The new comparison camera fits both complete sequences; verify it with real skinned models.

```sh
pnpm move:from-clip body_slam --compare
pnpm move:check moves/german_suplex.json
pnpm move:from-clip german_suplex --compare
pnpm move:strip german_suplex hit
```

The no-flag extraction rewrites the move hit data: inspect git diff and preserve other outcomes, contacts and named keys. Compare PNG frames in node_modules/.cache/compare and the strip in node_modules/.cache/german_suplex-hit.png. Compare separately for each move, because the compare directory is regenerated. Verify impact, contacts, endings and actual poses, not merely the checker. No extraction on the cloud without original model assets.

## Playable-game gate

```sh
pnpm build
node tools/playtest/career.mjs
```

That script drives a complete phone game path (390 × 844) and records screenshots in tools/playtest/shots. Inspect all pictures; also manually watch an entire match at that viewport with the edited move and a newly created move. All 92 checked-in files are drafts. Polish an existing move and a new move using all hit, miss and blocked outcomes with real wrestlers; mark each Ready, export and import in the game, then verify both become selectable. Local Ready queues an immutable release-review receipt only after saving; choose the exact receipt to inspect with the real roster before publication (see [Ready handoff](editor-ready-handoff.md)). The hosted editor requires manual export; queue receipt is not a release. Verify opposing body directions, contact, pin, miss/block, start/end continuity and return to map, plus no loading/request/page errors. Test actual roster and another pairing. A single successful automated script is not enough for release. Do not commit dist or version changes.

Source-only checks and receipts are tracked in HANDOFF.md, not repeated here. Keep only checks requiring actual models on this list; hosted persistence and synthetic-browser receipts belong in HANDOFF.md.
