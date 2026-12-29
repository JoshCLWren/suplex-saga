# Move editor: newest review faults (Dec 29, 13:48 CST)

Branch: `dot/local-agentastic-1229-1348`, cut from `604bc808` (`origin/dot/editor-integration`), with the real
wrestler models linked. No server was started. `dist/`, `assets/` and `moves/body_slam.json` were not changed.

## Sources checked

Review/result documents on `origin/dot/local-*` branches, newest first:

- `origin/dot/local-freebuff-1229-1339:docs/local/freebuff-1229-1339.md` (13:46) — 8 stale documentation claims.
- `origin/dot/local-agentastic-1229-1332:docs/local/agentastic-1229-1332.md` (13:37) — tests only, no open faults.
- `origin/dot/local-freebuff-1229-1321:docs/local/freebuff-1229-1321.md` (13:28) — 4 findings.
- `origin/dot/local-freebuff-1229-1300:docs/local/freebuff-1229-1300.md` (13:09) — 2 low findings.
- `origin/dot/local-checks-agy:docs/editor-local-results.md` (10:22) — browser/check results.
- `origin/dot/local-review-freebuff:docs/review-freebuff.md` (10:19) — 7 findings.

Already fixed on this checkout (verified, not re-done):

- `freebuff-1229-1321` findings 1, 2 and 4: failed saves keep a recoverable snapshot and still warn before leaving;
  a saved version whose history refresh fails reports "Saved …; history unavailable" rather than "Not saved";
  unsubmitted prop and contact form fields survive timeline changes. `freebuff-1300` findings 1 and 2 are the same
  cross-tab interleaving and failed-save message items, and the handoff explicitly keeps the hypothetical
  cross-tab locking architecture out until there is a concrete reproduction.
- `freebuff-1332` is a test-only lane with no open faults.

## Reproduced and fixed (`freebuff-1229-1339` items 1-8)

All eight claims were still true on this checkout. Reproduced by reading the docs and running a script that reads
the current `moves/*.json` hit results; the mismatches below matched the review exactly.

1. `docs/extraction-results.md` claimed 19 integrated extractions with raw counts. The tree integrates 17;
   `camel_clutch` and `top_rope_splash` remain pre-extraction placeholders (5 / 1.94 s / 1 and 7 / 1.66 s / 1).
   Rewrote the heading and table against the current files, marked the two parked moves, and fixed the contact
   counts and `quick_jabs` note (one authored jab, not a double jab).
2. `docs/editor-import-recovery.md` Finding 6 still said no remove control existed. Updated it to record the
   landed **Remove / Restore** control in `src/ui/importMoves.ts` and its history semantics.
3. That page linked to the missing `docs/local/freebuff-1229-1106.md`. Replaced the link with a description of the
   earlier review.
4. The held-prop panel was called **Scene → Held props** in `HANDOFF.md`, `docs/editor-local-checks.md` and
   `docs/move-file.md`. Changed all three to **Scene → Held prop spans**, matching `editorPropPanel.ts`.
5. `docs/move-file.md` claimed a roll-up pin uses `heldPose`.
   `moves/roll_up.json` has `"results": []`, so the example was removed.
6. `AGENTS.md` and `docs/NOW.md` still described #618 as pending. Updated them to say move files have landed and
   `edits.json` is legacy.
7. `HANDOFF.md` reported the 0.110.1 check as 135 files / 763 tests, which does not describe that tree. Replaced
   it with the current tree's count from `pnpm check` and the 0.110.1 file count.
8. `docs/move-file.md` said body-overlap checking "comes with posing (#617)". #617 is merged; the section now
   points to `pnpm move:clips` and the editor's clipping warnings.

## Test

Added `tests/editorDocs.test.ts`:

- Asserts `HANDOFF.md`, `docs/move-file.md` and `docs/editor-local-checks.md` use **Held prop spans**, and that
  `AGENTS.md` / `docs/NOW.md` no longer describe #618 as unlanded.
- Asserts the `docs/extraction-results.md` table still matches the pose counts, end times and contact counts of
  all 19 current `moves/*.json` hit results, so a doc/data drift fails `pnpm check`.

## Verification

- `pnpm check`: typecheck, oxlint, file-size check and the full test suite pass (142 files / 778 tests).
- `pnpm format:check`: pass.
- No server was started; `dist/`, `assets/`, `moves/body_slam.json` and move data were untouched.
