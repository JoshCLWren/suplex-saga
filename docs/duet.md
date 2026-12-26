# Working with duet agents

Owner, December 26: "Don't limit yourself, be ambitious, think beyond the work you know about. The game isn't done."

Six Sonnet agents, one lane each. Claude Code on the owner's computer is the integrator. The owner carries
messages between the two.

## The finished game

A player makes a wrestler, builds a stable, and after a career of grudges, betrayals and title fights ends it as
champion, with an ending worth seeing. It looks and sounds like a 16-bit classic, plays well on a phone, loads
fast and never loses a save. `game-design.md` says how it should behave.

## Rules for every agent

1. Read `AGENTS.md`, `HANDOFF.md` and the sections of `game-design.md` your job touches.
2. Take only issues labelled `lane:N` for your lane, oldest first. Comment `claimed: agent N` before starting.
3. One job, one branch (`duet/N-short-name`), one small pull request with `Refs #issue`. One open pull request
   at a time. Rebase on `main` before opening it.
4. **Never commit `dist/`, never change the version in `package.json`, never merge.** The integrator builds,
   versions, merges and releases. This overrides AGENTS.md.
5. **Never draw characters or scenery in code, and never use Pillowfort.** If you need art, comment on the issue
   with the file name, size and what is in each picture, and add the label `needs-art`.
6. **Never settle an open design question yourself.** Comment with two to four choices and your recommendation,
   add `needs-owner`, and take the next job.
7. A pull request says what you checked, with the output of `pnpm check`. If a screen changed, attach pictures
   at 390x844 and 844x390. If you could not run a browser, say "not seen on screen".
8. Found a bug or a gap outside your job? File a small issue with the right lane label. New ideas are welcome:
   label them `idea`.

## Lanes

| Lane               | Owns                                               | Mainly touches                                                                |
| ------------------ | -------------------------------------------------- | ----------------------------------------------------------------------------- |
| 1 Moves and feel   | every move looks right and hits hard               | `scripts/build-pairs.py`, `src/scenes/MoveStage.ts`, `src/systems/pairArt.ts` |
| 2 Career and story | a season with a beginning, rivalries and an ending | `src/systems/worldSimulation.ts`, `championships.ts`, `gameState.ts`          |
| 3 The city         | people you can talk to, contests, jail, shops      | `src/scenes/DojoScene.ts`, new files under `src/systems/`                     |
| 4 Match craft      | ringside, count-outs, managers, run-ins, finishes  | `src/scenes/BattleScene.ts`, `Ringside.ts`, `matchRules.ts`                   |
| 5 Show             | sound, music, menus, entrances, first five minutes | `src/ui/`, audio through `vendor/web-kit` (do not edit it)                    |
| 6 Quality          | checks, speed, phones, saves                       | `tests/`, `tools/playtest/`, `.github/`                                       |

`BattleScene.ts`, `DojoScene.ts`, `UIManager.ts` and `gameState.ts` are shared and large. Keep edits there
small and put new behaviour in new files.

## Art sources

The painted source sheets are on the branch `art/two-man-suplex-test`. Read them with
`git show origin/art/two-man-suplex-test:assets/sprites/parts/<name>`. Do not merge that branch.

## Integrator's part

Reviews and merges in order of arrival, resolves conflicts, builds `dist/`, bumps the version, releases, updates
the playable page, orders art for `needs-art`, and brings `needs-owner` questions to the owner as one batch of
multiple choice.
