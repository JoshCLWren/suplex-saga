# Job board

> **Current December 31 move work:** [Model-neutral move authoring and delivery loop](move-authoring-loop.md) supersedes the historical author/reviewer assignments, retired Blender/art paths, and release instructions below for typed 3D moves. Any authorized worker may directly self-claim an eligible typed move; another model independently reviews without waiting for Dot. Josh judges the visual, and any Josh-authorized coordinator handles tested release. Dot helps coordinate, but is not the gate. GitHub claims and explicit current owner decisions win.

How any agent works on Suplex Saga: cloud agents (dot, duet), Codex (Astra, Sol) or any Claude model. The board is
GitHub issues. Josh, December 27: agents do the work; Claude reviews and merges, and any Claude model can do that
by following the integrator steps below.

## Who does what (Josh, December 27)

| Who                 | Does                                                                                                                               | Never                                |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------ |
| **dot** (Astra 6.2) | builds `lane:blender` and `astra` issues                                                                                           | reviews or merges                    |
| **duet** (Sonnet)   | reviews every pull request it did not write; between reviews builds `lane:career`, `lane:quality`, `lane:match-craft`, `lane:city` | reviews its own pull request, merges |
| **dot** reviewing   | reviews duet's pull requests (duet can't review its own)                                                                           | merges                               |
| **Claude Code**     | on demand: releases reviewed pull requests and fixes only what every agent has tried and failed at; writes no code by default (Josh, Dec 27)        | is the only one that merges          |

Reviews come before building: duet checks `needs-review` first, every time it picks new work.

## Lanes

An agent takes only issues with its lane label, oldest first, and never one marked `needs-owner`, `needs-art`, `idea`
or `on-hold`. Since December 28 the game is 3D only: take no 2D work.

| Label              | Lane                                                        | Mainly touches                                        | How to check                                                                            |
| ------------------ | ----------------------------------------------------------- | ----------------------------------------------------- | --------------------------------------------------------------------------------------- |
| `lane:quality`     | checks, tests, playtest scripts, speed                      | `.github/`, `tests/`, `tools/playtest/`               | `pnpm check`                                                                            |
| `lane:career`      | balance, promises, rivalries, titles, the manager's story   | `src/systems/`, `src/data/`                           | a rule test that fails first                                                            |
| `lane:match-craft` | ringside, throw-outs, weapons, rivals using the ropes       | `src/scenes/battle/`, `MoveStage.ts`, `matchRules.ts` | rule tests + pictures                                                                   |
| `lane:city`        | the map, shops, jail, bank, hospital                        | `src/scenes/dojo/`, `src/ui/screens/`                 | pictures at 390x844 and 844x390                                                         |
| `lane:blender`     | **stopped, see #622** (was: one Blender move per issue)                                  | `tools/blender/moves/`, `docs/moves/`                 | `tools/blender/check_move.sh <move> vN` prints `GATE PASS` ([runbook](build-a-move.md)) |
| `astra`            | move sheets and reviews                                     | `docs/moves/`                                         | Dot (Astra 6.2) in its tab; `tools/agents/astra.sh` for very hard 3D problems            |
| `lane:shared`      | shared Blender code, new move families, validator, paint-over pipeline | anything                                   | local Codex CLI (`gpt-6.3-astra`, low), started by main with a brief; main pushes and opens the PR |

## Rules for every agent

1. Read `AGENTS.md`, `HANDOFF.md` and the part of `game-design.md` your issue touches.
2. Claim before starting: comment `claimed: <agent name>` on the issue. Someone else's claim younger than 24 hours
   means leave it alone.
3. One issue, one branch (`<agent>/<lane>-<issue>`), one small pull request with `Refs #<issue>` and the label
   `needs-review`. At most two open pull requests per agent; update them from `main` before starting anything new.
4. **Never commit `dist/`, never change `version` in `package.json`, never merge, never edit
   `src/data/moves/edits.json` wholesale, never touch `vendor/web-kit/`.**
5. Never draw characters or scenery in code. Need art: comment the file name, size and what is in each picture, add
   `needs-art`, move on.
6. Never settle an open design question (`game-design.md` marks them **Open**). Comment two to four choices with your
   recommendation, add `needs-owner`, move on.
7. The pull request says what you checked, with the output of `pnpm check` (and `GATE PASS` for Blender moves). If a
   screen changed, attach pictures at 390x844 and 844x390, or write "not seen on screen".
8. Never write code to repair, migrate or keep old saves working (Josh, Dec 27).
   Men and women never fight; every wrestler is male.
9. **Small, separate files, so builders don't collide.** New behaviour goes in a new file with one job, called
   from the big shared file in a line or two; never grow `gameState.ts`, `worldSimulation.ts`, `BattleScene.ts`,
   `DojoScene.ts`, `UIManager.ts`, `MoveStage.ts` or `types.ts` with new logic. `pnpm check` fails on any source
   file over 400 lines, and on any older big file (`scripts/file-size-baseline.json`) that grows. Splitting a big
   file is its own pull request, never mixed with a feature, and only when no other open pull request touches it.
10. Out of issues in your lane: file `idea` issues and stop.

## Review and merge (the integrator)

An agent running a different model from the author reviews. A pass is the comment `review: pass <head sha>` and the label
`reviewed`; any new push removes it. Pull requests touching shared Blender code, `MoveStage.ts`, `pairArt.ts`,
`gameState.ts` or saves get a Claude (Opus or Sonnet) review.

The integrator (Claude Code, any model), whenever Josh says work is waiting:

```sh
gh pr list --label reviewed                        # candidates
gh pr checks <n>                                   # green on the head commit?
```

For each reviewed, green pull request: check out its branch, run `pnpm check` and `pnpm build`, bump `version`
(patch for fixes and tooling, minor for anything a player would notice), commit the version only (never generated `dist/`), push, then
`gh pr merge <n> --merge --match-head-commit <sha>`, pull `main`, confirm it matches, `gh release create vX.Y.Z`.
Three or more waiting: combine them on one `release/` branch from `main` and test once. Full steps:
`.claude/skills/ship-release/SKILL.md`. Then answer `needs-owner` issues as one multiple-choice batch to Josh,
and record answers in `docs/decisions.md`.

## Stopping

An agent parks after three merged pull requests, or when told to: it finishes the pull request it is on and takes
nothing new.
