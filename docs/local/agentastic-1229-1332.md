# Agentastic audit: untested editor and move-loading behaviour (December 29, 13:32)

Branch: `dot/local-agentastic-1229-1332`. No move data, `dist/` or `assets/` were changed. No server was started.

## Real fault found and fixed

`tools/moves/editorHandPose.ts` (`applyDetail`) validated the whole document with the game's strict `readMove`.
That made the head and hand detail controls throw on a reopened locally authored draft that was structurally
navigable but still failed a move rule (for example a diving move whose attacker had been dragged off the
turnbuckle). The editor is explicitly meant to keep those drafts editable, and every other edit path already
does. `applyDetail` now uses the editor's structural parser (`readEditableMove`) so rule-breaking drafts stay
editable, while malformed values (non-finite/out-of-range angles, duplicate pose IDs) are still refused and
Ready/export stay strict. Regression coverage is in `tests/editorDraftDetail.test.ts`.

## Other untested behaviour covered

Editor:

- `finishBodyDrag` / `pointerDrop` had no tests. The commit path now covers a drag that attaches a visible
  target, a pointer outside the pane that commits without snapping, a cancelled drag, an unchanged preview and
  the `inserted` flag for a drag that created a step (also exercising pane-relative pointer coordinates).
- `editorBundledChoice.differentBundled` was only compared with top-level key order; a same move with nested
  member order reversed now compares equal, while a changed value or reordered array is still different.
- `editorMoveSource` now proves an invalid move ID is rejected before any storage or network access.

Move loading:

- `knownMoves` (the move set offered in the match menu) was untested. Tests cover the built 3D list sorted with
  `quick_jabs` first, ready imported files appearing, a Draft file hiding the built move, restoration after
  removal, removal of that hidden move on reload, and deduplication for a move already on a wrestler's list.
- The move checker had uncovered branches: duplicate pose IDs, a first pose not at zero, a hit without an
  impact, dangling impact/held/contact pose names, a held pose on the last key, reversed prop spans, category
  and `on_top_rope` disagreement, duplicate foe entries, and a hand/foot below the mat in both a pose and a size
  override.
- Import storage now checks that an unreadable storage read reports `unavailable`, and refuses to write or reset
  raw bytes blindly.
- `src/data/moveFile/vec.arc` (used to swing held props and point limbs) now covers shortest-arc rotation and a
  deterministic half turn across both axes.

## Verification

`pnpm check` passes: 143 files, 785 tests (up from 139/772), typecheck, lint and file-size checks included.
`pnpm format:check` passes. Only tests and `tools/moves/editorHandPose.ts` changed; the move files were untouched.
