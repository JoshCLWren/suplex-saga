# Move editor fault fixes (agentastic-1229-1034)

Date: 2026-12-29. Branch: `dot/local-agentastic-1229-1034`.

## Sources reviewed

- `origin/dot/local-review-freebuff:docs/review-freebuff.md` (newest, 10:19) — seven findings.
- `origin/dot/local-checks-agy:docs/editor-local-results.md` (10:22) — browser/check results.
- `origin/dot/local-extract-agentastic:docs/extraction-results.md` (10:23) — clip extraction notes.

## Findings from `docs/review-freebuff.md`

| # | Finding | Status on this branch | Evidence / action |
|---|---|---|---|
| 1 | `tests/moveClipping.test.ts` exceeded the 5000 ms timeout | Already fixed before this pass | `npx vitest run tests/moveClipping.test.ts` passes all 6 tests in 1.79 s; full `pnpm check` runs 671 tests in 26 s |
| 2 | Locally saved moves could not be loaded as Source/rules/library | Already fixed before this pass (072a1c6, merged in 52cb8b8) | `editorMoveSource` resolves saved revisions first and every picker uses it; `tests/editorMoveSource.test.ts` covers bundle vs saved vs new local ID |
| 3 | Opening a catalog move silently restores an older IndexedDB revision | Superseded by the saved-source decision in 072a1c6 | Saved revisions now deliberately outrank bundled content (asserted in `tests/editorMoveSource.test.ts`); the panel still shows `Reopened version #N` |
| 4 | Exporting a Ready move wrote `status: "ready"` | **Fixed** | Export now always uses checked draft JSON via `exportDownload`; entry no longer special-cases `doc.status === 'ready'`. Acceptance harness assertions updated to expect `draft` |
| 5 | `retime` rejected valid retimes when `after * 1000` rounded up | **Fixed** | `retime` now converts bounds with `Math.round(seconds * 1000)`, avoiding `Math.ceil(2007.0000000000002)` overflow for values such as `2.007` |
| 6 | `editorEdit.locked` disagreed with `editorBlend.locked` for gripping hands | **Fixed** | `editorEdit.locked` now treats `shape === 'grip'` as locked, matching the blend rule and refusing drags until release |
| 7 | `tools/moves/editor.entry.ts` is over 400 lines | Not changed (maintainability note, not a runtime bug) | File is 459 lines; `node scripts/check-file-size.mjs` only walks `src/` and passes |

### Tests added

- `tests/editorTimeline.test.ts`: `retime` moves a key before a pose at `seconds: 2.007`.
- `tests/moveEditorEdit.test.ts`: gripping hand is locked until released and `exportDownload` downgrades a ready revision to a draft.

## Other fixes required for the checks

- `src/scenes/three/pairRenderer.ts`: the merged `matchAngle` import left three references to the removed `TURN` constant; replaced them with `MATCH_STAGE_TURN`. This was failing `pnpm typecheck`.
- `tools/move-editor/acceptance/check-playback.ts`: replaced an unsafe optional-chain non-null assertion flagged by `pnpm lint` with a checked impact pose lookup.
- `tools/move-editor/file-editor.html`: added an empty data-URI favicon so `/file-editor` no longer logs the `favicon.ico` 404 reported in `docs/editor-local-results.md`.
- Formatted the touched acceptance-harness files with the repo Prettier config so `pnpm format:check` passes.

## Verification

- `pnpm check`: passed — typecheck, oxlint, file-size check, 114 test files / 671 tests.
- `pnpm format:check`: passed.
- `moves/body_slam.json`, `dist/`, and `assets/` were not modified. `assets/3d/packs` remains untracked and was not staged.
