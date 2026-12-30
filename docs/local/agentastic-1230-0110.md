# Agentastic audit: failed first save poisoned Ready session (December 30, 01:12 CT)

Branch: `dot/local-agentastic-1230-0110`, based on the newest unmerged editor branch
`origin/dot/local-agentastic-1230-0055` (`961ff83b`, which includes current `origin/main` 0.112.1).
Issue: #620 (claimed before work). No merge, no `dist/`, `assets/`, version or move-data change;
`moves/body_slam.json` untouched. No server was started.

## Scope

Reviewed the newest unreviewed code path — `tools/moves/editorVersionWriter.ts` on `961ff83b`
and current main — and reproduced Freebuff's 00:48 Finding 1 from
`docs/local/freebuff-1230-0048.md`: after a newly created or imported move's first save fails
because `store.list` throws, `versionWriter.fresh` treats the still-unsaved session
(`revision === undefined`) as a cross-tab conflict and calls `conflict()`. That sets `stale`
permanently. Ready then refuses with "Another tab changed this move", and Retry save and every
later edit keep failing even after storage recovers.

## Reproduced failure

Focused regression with a fake store whose `list()` throws once for the first write of a new ID,
then works, and `save()` counting commits:

1. `writer.write(before, next)` fails as expected (`false`, 0 saves).
2. `writer.fresh(next)` rejected with
   `Error: Another tab changed this move. Reopen it to use the latest saved version.` instead of
   observing that nothing is saved yet.
3. The subsequent Retry `writer.write(before, next)` would return `false` and commit nothing.

## Fix and regressions

- `tools/moves/editorVersionWriter.ts`: `fresh` now always reads the head revision first. An
  already-stale session still conflicts, a non-imported session with an unknown revision still
  conflicts, and an unseen import conflicts only when a head revision already exists. If the head
  read itself throws, the session is not marked stale, so Retry stays possible. Real revision
  mismatches still throw the same stale conflict.
- New `tests/editorVersionWriter.test.ts`:
  - `a failed first save does not poison Ready version checks for a new import`: fails before the
    fix with the stale conflict above; after the fix `fresh` resolves and the Retry write commits
    once.
  - `a fresh check still rejects when another tab advanced the saved revision`: verifies the
    existing cross-tab protection is preserved.

## Verification

- Focused: `pnpm exec vitest run tests/editorVersionWriter.test.ts` — 2/2 passed (regression failed
  first against the old `fresh`).
- `pnpm check` — typecheck, oxlint, file-size check and **160 files / 886 tests** pass.
- `pnpm exec prettier --check` on the two changed files — format ok.

Model-free logic evidence only; no real-roster or phone claim.
