# Agentastic audit: editor Open JSON read order (December 29, 14:39)

Branch: `dot/local-agentastic-1229-1439`, based on main `c004cbc1` (working tree at `54e226ff`, the release commit
just before the two docs/tooling commits). Reviewed the newest `origin/dot/local-*` heads
(`dot/local-freebuff-1229-1416`, `dot/local-agentastic-1229-1420`) and current main for an untested editor or
move-loading fault. No move data, `dist/` or `assets/` were changed. No server was started.

## Fault found and fixed

The editor's **Open JSON** control (`tools/moves/editorTransport.ts`, `fileControls`) read the picked file with
`await file.text()` and then called `open(...)` with no read-order guard. Picking a second file before the first
read finished could let the older file land last and replace the newer document (and become the newest saved
revision). This is the low finding recorded in `docs/local/freebuff-1229-1416.md`; it had no regression test.

Reproduced first with a failing test: two picks were started, the newer one finished first and the older one
finished last. The old behaviour opened both documents in that order.

The fix moves the picked-file read into a small module, `tools/moves/editorFilePick.ts`, which uses the existing
`importReads()` ticket gate from `src/data/moveFile/imports.ts` (the same guard the game's import file picker
already uses). A stale read is ignored without parsing or opening it. `fileControls` now calls the picker.

## Regression coverage

`tests/editorFilePick.test.ts` (2 tests):

- a slower earlier file never replaces a newer pick, even when the newer read finishes first;
- a normal single pick still opens its parsed move.

## Verification

`pnpm check` passes: 149 files, 806 tests (up from 149/804), typecheck, lint and file-size checks included.
`pnpm format:check` passes (3 changed code files). Only `tools/moves/editorTransport.ts`,
`tools/moves/editorFilePick.ts`, `tests/editorFilePick.test.ts` and this note changed.

Existing Agentastic coverage was not duplicated: the 13:32 and 14:20 audit tests were left untouched, and the
other new authoring controls already have focused unit tests on main.
