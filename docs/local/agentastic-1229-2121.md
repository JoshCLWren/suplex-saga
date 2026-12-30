# Agentastic audit: timeline commits nudged bodies apart (December 29, 21:22 CT)

Branch: `dot/local-agentastic-1229-2121`, based on `origin/dot/local-agentastic-1229-2019` (PR #638 body
separation plus the 2003/2019 fixes). Issue: #619 (claimed before work). No merge, no `dist/`, `assets/`, version
or move-data change; `moves/body_slam.json` untouched. No server was started.

## Scope

The newest unreviewed code path is still PR #638's body separation, specifically the commit wiring in
`tools/moves/editor.entry.ts` and `tools/moves/editorTimelinePanel.ts`. Freebuff's 21:14 review found a real
failure there: the timeline panel's `commit` callback called `separate(next)` unconditionally, so non-pose actions
nudged the defender's geometry.

## Reproduced failure

`timelinePanel` routes every write through `a.commit` (`editorTimelinePanel.ts`: Ready, Set impact, Restore version,
Add step here, Delete step, timeline drag retime and keyboard retime). In `editor.entry.ts` that callback called
`separate(next)` before saving. With "Keep bodies apart" enabled and a sinking pose at the playhead, clicking
**Ready** changed the defender's hips (for example `forward: 0.3` nudged to `0.4`), silently saving different pose
data as the Ready version. The same happened on Set impact, Restore version, both retime paths, and step add/delete.

## Fix and regression

- `tools/moves/editorSeparation.ts`: new `commitWithSeparation(next, kind, separate)` returns the exact move for
  `'timeline'` commits and only calls `separate` for `'pose'` commits.
- `tools/moves/editor.entry.ts`: the `timelinePanel` commit now uses `'timeline'`; pose-edit commits (pane body
  drags, finished drags, detail/turn/preset edits) keep `'pose'`.
- `tests/editorSeparation.test.ts`: added one focused regression proving a Ready metadata commit keeps the sinking
  pose byte-for-byte while a pose edit still nudges it.

## Verification

- Focused: `pnpm vitest run tests/editorSeparation.test.ts` — 6/6 pass.
- `pnpm check`: typecheck, oxlint, file-size check and **136 files / 765 tests** pass.
- `pnpm format:check`: pass.
