# Agentastic audit: Ready check must pin the verified empty history (December 30, 2026)

Branch: `dot/local-agentastic-1230-0200`. No production move data (`moves/body_slam.json` untouched),
`dist/`, `assets/` or `package.json` version changes. No server was started. No merge.

## Scope

- Newest unmerged editor code: `origin/dot/local-agentastic-1230-0110` (`d48b64e3`, the failed-first-save
  `versionWriter.fresh` fix and its regression test). Merged current `origin/main` (`1e4fd817`, 0.112.1)
  and cherry-picked `d48b64e3` into this branch.
- Audited `tools/moves/editorVersionWriter.ts` against the editor Ready flow
  (`tools/moves/editorTimelinePanel.ts`), which calls `writer.fresh(doc)` before marking Ready and committing.

## Real failure reproduced

`fresh()` for a new/unseen import passed when `store.list()` returned no head, but it did not record that
verified empty head on the session. If another tab saved the same ID between the Ready check and the
Ready commit's `write()`, `write()` read the new head with `head()` and used it as its compare-and-append
expected revision. The click therefore reported "Checking latest saved version…" and then silently adopted
and appended over the other tab's revision instead of conflicting and marking the session stale.

Reproduced first with a focused test: after `writer.fresh(next)` succeeded on an empty store, a fake
second tab saved revision 1; the subsequent `writer.write(before, next)` resolved `true` and passed
expected `1` to `store.save`, saving revision 2. The failing assertion was `expected true to be false`.

## Fix

`tools/moves/editorVersionWriter.ts`: when `fresh()` permits an unseen import because the head is still
`null`, it now pins `session.revision = headRevision` (`null`) and clears `session.unseenImport`. The
following `write()` therefore compares against the verified empty head; if another tab saved meanwhile,
`store.save` rejects with `StaleVersionError` and the writer returns `false` without appending.

## Regression added

`tests/editorVersionWriter.test.ts`:
`a passed Ready check for a new import does not adopt a save that arrives before the write`.

The fake store advances the head after `fresh()` and throws `StaleVersionError` on a mismatched expected
revision. The test asserts `write()` returns `false`, `save` was called with expected `null`, and the other
tab's revision 1 is untouched.

## Verification

- Reproduced failure before the fix: 1 failed / 2 passed in `tests/editorVersionWriter.test.ts`.
- After the fix: 3/3 passed.
- `pnpm check`: typecheck, oxlint, file-size and tests passed — 159 files / 875 tests.
- `pnpm format:check`: format ok (2 changed code files).

Model-free logic evidence only; not seen in a real browser or phone.
