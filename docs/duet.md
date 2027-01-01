# Working with duet agents

**Superseded December 27 by [docs/agents/job-board.md](agents/job-board.md)**, which covers every agent (dot, duet,
Codex, Claude) and the newer lanes. Kept for history.

Josh, December 26: "Don't limit yourself, be ambitious, think beyond the work you know about. The game isn't done."

**Status (Josh, December 26):** no permanent decision on this setup. Agent work is judged on its quality and on how
well it fits Josh's vision in `game-design.md`, not on who wrote it.

Duet runs Sonnet agents, one lane each. Claude Code on Josh's computer is the integrator. Josh carries
messages between the two.

## First goal: one complete career, start to finish

Make a wrestler, run one rivalry with a betrayal, win a title match. **No ending yet** (Josh,
December 26): the career carries on. Nothing is widened until that path works from a new game to the title, on a phone. After that: more rivalries, the city, match craft,
sound and menus, and a game worth finishing again.

## Lanes

Start with three. **Quality goes first:** no pull request merges until the check that runs on every pull request
is on `main`.

| Label | Lane | Mainly touches |
| --- | --- | --- |
| `lane:quality` | checks, save test, phone-size test, speed | `.github/`, `tests/`, `tools/playtest/` |
| `lane:career` | rivalry, betrayal, title | `src/systems/worldSimulation.ts`, `championships.ts`, `gameState.ts` |
| `lane:moves` | every move looks right and hits hard | `scripts/build-pairs.py`, `src/scenes/MoveStage.ts`, `src/systems/pairArt.ts` |

Later, once PRs are merging smoothly (two merge rounds in a row with nothing sent back): **match craft**
(ringside, count-outs, managers, run-ins), **city** (people to talk to, contests, jail, shops), **show** (sound,
music, menus, entrances, first five minutes).

`BattleScene.ts`, `DojoScene.ts`, `UIManager.ts` and `gameState.ts` are shared and large. Keep edits there
small and put new behaviour in new files.

## Rules for every agent

1. Read `AGENTS.md`, `HANDOFF.md` and the parts of `game-design.md` your job touches.
2. Take only issues with your lane label, oldest first. Comment `claimed: <lane>` before starting.
3. One job, one branch (`duet/<lane>-<issue>`), one small pull request with `Refs #issue`.
4. **At most two open pull requests per lane.** Update them from `main` before starting anything new.
5. **Never commit `dist/`, never change the version in `package.json`, never merge.** This overrides AGENTS.md.
6. **Never draw characters or scenery in code, and never use Pillowfort.** If you need art, comment with the file
   name, size and what is in each picture, add `needs-art`, and go on to your next issue.
7. **Never settle an open design question yourself.** Comment with two to four choices and your recommendation,
   add `needs-owner`, and go on to your next issue.
8. A pull request says what you checked, with the output of `pnpm check`. If a screen changed, attach pictures
   at 390x844 and 844x390. If you could not run a browser, say "not seen on screen".
9. **Out of labelled issues: file `idea` issues and stop.** Nobody builds an idea until it has a lane label.

## Review and merge

- **Review by another agent, never the author.** Quality reviews moves, moves reviews career, career reviews
  quality. A pass is the comment `review: pass <head sha>` plus the label `reviewed`. Any new push removes the
  label and needs a new review.
- **Claude Code merges**, checking about once an hour while its session is open, and whenever Josh says
  there is work waiting. It merges only a `reviewed` pull request with a green check on that exact commit, then
  builds ignored `dist/` locally, bumps the version, releases and updates the playable page. Never commits generated dist.
- **Claude Code picks up `needs-art`** (orders the painting) and **`needs-owner`** (puts the questions to the
  owner as one multiple-choice batch) on the same rounds.

## Stopping

Each agent parks after **three merged pull requests**, or as soon as it is told to park: it finishes the pull
request it is on and takes nothing new. Josh can raise the limit.

## Art sources

The painted source sheets are on the branch `art/two-man-suplex-test`. Read them with
`git show origin/art/two-man-suplex-test:assets/sprites/parts/<name>`. Do not merge that branch.
