# Agentastic audit: metadata panels nudged bodies apart (December 29, 21:44 CT)

Branch: `dot/local-agentastic-1229-2135`, based on the newest branch `origin/dot/local-agentastic-1229-2121`
(PR #638 body separation plus the 2003/2019/2121 fixes), merged with `origin/main` (0.112.1) so the current main
editor panels are present. Issue: #619 (claimed before finishing). No merge, no `dist/`, `assets/`, version or
move-data change; `moves/body_slam.json` untouched. No server was started.

## Scope

Reviewed the newest unmerged code path (body separation, `tools/moves/editor.entry.ts`,
`tools/moves/editorSeparation.ts`, `src/data/moveFile/clipping.ts`) together with current main's editor panels
(`tools/moves/editorDetailPanel.ts`, `editorRulesPanel.ts`, `editorContactPanel.ts`, `editorPropPanel.ts`).

## Reproduced failure

PR #638's separation runs after any commit that goes through `DetailPanelOptions.commit` (`editor.entry.ts` wraps
it with `commitWithSeparation(next, 'pose', separate)`). On current main that callback is shared with three
**metadata-only** panels:

- `rulesPanel` — "Apply rules" (`editExistingRules`),
- `contactPanel` — add/edit/delete a contact span (`saveContact`/`deleteContact`),
- `propPanel` — add/edit/delete a held-prop span (`saveProp`/`deleteProp`).

With "Keep bodies apart" on (the default) and the playhead on a key whose attacker/defender solids overlap (for
example the Body Slam `scoop` hit key at a large/small pairing), clicking "Apply rules" or saving a contact/prop
span called `separate(next)`, nudged the defender's hips sideways and saved that nudged geometry as part of the
metadata edit. The 2121 fix only excluded the timeline panel's commit; these three panels still ran the pose nudge.

## Fix and regression

- `tools/moves/editorPanelCommits.ts`: new pure `metadataPanelCommit()` seam that routes metadata panels to
  `commitMetadata`.
- `tools/moves/editorDetailPanel.ts`: rules, contact and held-prop panels now use the metadata commit; pose edits
  (head, hand, turn, preset, drag) keep the pose commit.
- `tools/moves/editor.entry.ts`: `DetailPanelOptions.commitMetadata` runs `commitWithSeparation(next, 'timeline', separate)`
  so metadata commits keep the exact move, while `commit` stays `'pose'`.
- `tests/editorSeparation.test.ts`: added a focused regression that takes a real rules edit and a real contact-span
  edit, runs them through the metadata commit and asserts the sinking defender pose is byte-for-byte unchanged,
  while a pose commit still nudges `hips.forward` 0.3 → 0.4; it also asserts the panel routing uses the metadata
  commit.

## Verification

- Focused: `pnpm vitest run tests/editorSeparation.test.ts` — 7/7 pass.
- `pnpm check`: typecheck, oxlint, file-size check and **159 files / 879 tests** pass (merged baseline 878).
- `pnpm format:check`: pass (6 changed code files).
