---
name: ship-release
description: Release Suplex Saga - checks, version, pull request, merge, tag, issues, handoff and the claude.ai pages. Use when work is finished and verified, or Josh asks to merge or wrap up. Josh has said never to hesitate on releases.
---

# Ship a release

Ship finished, verified work without asking (Josh, December 23, 2026). Leave no pull request open.

1. `pnpm check` and `pnpm build`. Leave the generated `dist/bundle.js` untracked; publish the build artifact, not a Git commit containing dist. Watch what changed (`watch-the-game`).
2. Bump `version` in `package.json`: minor if a player would notice, patch if not. Do not ask which.
3. File an issue for every loose end (search first), then `HANDOFF.md`, and the docs if rules changed.
4. Push a branch, open a pull request with `Closes #n` or `Refs #n` for its issue, and merge it with
   `gh pr merge --merge --match-head-commit <sha>`. Never push to `main` directly. There is no CI, so your local checks are the gate.
5. Pull `main`, confirm it matches the tested commit, and run `gh release create vX.Y.Z`.

## The claude.ai pages (private)

Update them when Josh wants to play on a phone or edit moves. Publish to the same page, never a new one, and
read its live version first.

| Page | Slug | Files |
|---|---|---|
| Game | `4e84d488-1d1b-445f-9c16-43d39164eae4` | `index.html`, `dist/bundle.js`, `assets/` except `assets/sprites/parts/` |
| Move tree | `470093f8-1f01-43da-ad97-051865d06a30` | a picture page built from `docs/move-tree.md`; rebuild when families change |
| Move editor (old; not republished, see #622) | `bf815d94-708d-47f9-8931-fe2ffcbbfb44` | everything `node scripts/build-editor.mjs` puts in `tools/move-editor/dist/` |
| Progress page | `41453f63-4498-4e1d-814e-6adbca83510c` | `tools/progress-page/` (see its README); update when a 3D move ships |

- Game: publish a copy of the bundle without its last `//# sourceMappingURL=` line. Keep the page's
  `<meta name="claude:search" ...>` line in the head of `index.html`; the repo's copy does not have it.
- Move editor also runs locally and writes straight into `src/data/moves/` (`tools/move-editor/README.md`); commit
  those changes rather than overwriting them.
- Move editor: moves Josh saves are in the page's `moves` collection. Read them before republishing, and copy
  them into `src/data/moves/edits.json` without overwriting what is there. A move with layers keeps its keys as text in `keysText`;
  unpack it with `unpack` from `tools/move-editor/store.ts`.
