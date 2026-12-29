# Agentastic audit: local-history failure in the editor's move loader (December 29, 16:45)

Branch: `dot/local-agentastic-1229-1631` (based on current `origin/main` `8526a863`). No move data,
`moves/body_slam.json`, `dist/` or `assets/` were changed. The temporary editor server started for the
browser acceptance run was stopped.

## Scope

Reviewed the newest `origin/dot/local-*` branch (`origin/dot/local-agentastic-1229-1606` at `94a8ef7c`,
its `limbs.ts` ring-target regression plus notes; the sibling `origin/dot/local-freebuff-1229-1606` was
docs-only) and current main `8526a863` (merged braced-limb clamp `4183dd79`, visible-body measurement
`ee521b2b` and clip preview `3e0d5dc2`), without duplicating earlier Agentastic coverage. I also ran a
v8 coverage pass over `src/data/moveFile`, `src/scenes/three/fromFile` and `tools/moves` to check for
new untested code paths. Coverage confirmed the ring-target branch the newest local branch covers and
showed no other untested path in the two merged poser fixes.

I ran `tools/move-editor/acceptance/browser.mjs` against current main at 1280x800 and 390x844: all
editor acceptance cases passed (direct drag, dual views, sticky body targets, contacts/props, outcome
metadata, compact workspace, Ready/export/reimport), so the fault below is not covered by that harness.

## Reproduced fault

`tools/moves/editorMoveSource.ts` awaited `store.list(id)` with no error handling, and each
`store.read(id, revision)` in its history loop could reject unguarded. Therefore, on an editor page where
browser storage is restricted or IndexedDB cannot be opened (for example a private embedded page, or a
temporary storage error), the picker could not open **any** bundled move: `editorMoveSource` rejected
before falling back to `/moves/<id>.json`, even though the move file itself is readable. The documented
behaviour is that restricted storage reports a save error, not that it makes the editor unusable.

A single unreadable row could also abort the whole load instead of falling through to an older readable
version, even though the versions panel already treats each row independently.

Reproduced first with a scratch test using a `VersionStore` whose `list` rejected while a valid bundle
was supplied (promise rejected with `storage unavailable`), and a second store whose newest `read`
threw (`Damaged row`) but older revision was readable (whole load rejected).

## Fix and regression

`editorMoveSource` now treats a failed `store.list` as no local history and continues to the bundled
move, and skips a history row whose `store.read` fails so an older readable revision (or the bundle)
can still open. Saving still reports its own failure through the existing version writer.

Added a regression to `tests/editorMoveSource.test.ts` (`5` tests now): a failing local history still
opens the bundled move with a null source revision, and a throwing newest revision falls back to the
older readable one (keeping the newest raw revision for compare-and-append).

## Verification

- `pnpm check`: **151 files, 835 tests** (up from 834); typecheck, lint and file-size checks pass.
- `pnpm format:check`: pass (`2 changed code files`).
- Only `tools/moves/editorMoveSource.ts`, `tests/editorMoveSource.test.ts` and this note changed.
