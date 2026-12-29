# Architecture

How the code is laid out, how the parts talk to each other, and where new behaviour goes. The file-by-file
table is in `AGENTS.md`; the intended game is in `game-design.md`.

## The four parts

| Folder         | Holds                                                             |
| -------------- | ----------------------------------------------------------------- |
| `src/scenes/`  | What Phaser draws and animates: the map and the bout              |
| `src/ui/`      | Menus and the HUD, as HTML over the canvas                        |
| `src/systems/` | Rules, saved state, and the helpers that build pictures and sound |
| `src/data/`    | The roster, moves, rooms, styles, names and talk                  |

Shared types are in `src/types/`, one file to a subject, and imported from `src/types.ts`; what a bout is made of is in `src/scenes/battle/types.ts`. `src/main.ts`
loads the save, starts Phaser, builds the `UIManager` and runs the title screen.

Keep the rules in `systems/` independent of scene objects and UI so the tests can run them without a game on
screen. This is the intended boundary, not a claim that the dependency graph is clean today:

- `climbChance.ts`, `damage.ts`, `floorFight.ts` and `moveRules.ts` import shared match figures from
  `scenes/battle/tuning.ts`.
- `characterRenderer.ts` imports the Three model-sheet and hand-texture helpers from `scenes/three/`.
- `wrestlerPortraits.ts` imports the Three model-sheet helper and `ui/wrestlerFaces.ts`.

These are existing exceptions, not a pattern to extend. Keep new rules free of scene and UI dependencies.
`data/roster.ts` does import from `systems/`, to dress the wrestlers.

## Scenes

- `BootScene` loads the art, then starts the map.
- `DojoScene` is the whole overworld, every room of it. Its jobs are split into `scenes/dojo/`.
- `BattleScene` is one bout. It keeps the bout's state; `scenes/battle/` holds the rules and staging, one
  concern per file. Each module declares, as a type, the members of the scene it may touch.
- `MoveStage` plays a single move's keyframes, with its parts in `src/scenes/stage/`. `Ringside` and `RoyalBrawl` draw what goes on around it.

A bout starts when `UIManager.startCustomMatch` starts `BattleScene` with a `MatchDef`, and ends when
`BattleScene` starts `DojoScene` again.

## Scenes and the HTML overlay

The scenes tell the UI what happened with events on `game.events`. The UI answers by calling methods on the
scene.

| Direction          | How                                                                                                 |
| ------------------ | --------------------------------------------------------------------------------------------------- |
| Map to UI          | `dojo-*` and `room-changed` events, heard in `ui/UIManager.ts`                                      |
| UI to map          | `UIManager.getDojoScene()`, then a method                                                           |
| Bout to UI         | `battle-ui-update` with a `BattleUISnapshot` (built in `scenes/battle/hud.ts`), then `battle-ended` |
| UI to bout         | `UIManager.getBattleScene()`, then `ringBell`, `doMenu` or `returnToDojo`                           |
| UI to bout, layout | `battle-ui-layout`, so the ring is fitted above the command panel                                   |

A choice in a match goes: button in `ui/screens/battleHud.ts`, `doMenu` in `scenes/battle/actions.ts`, the
module that carries it out, then a new snapshot that redraws the HUD. What is on the menu, and why a choice is
locked, is decided in `scenes/battle/menu.ts`.

## State and saves

`gameState` (`systems/gameState.ts`) is the one holder of the save (`gameState.data`, a `SaveData`). What it
does is split by domain in `systems/state/`; each file there names the parts of `gameState` it may touch. The
methods you call on `gameState` are listed by the same domains in `systems/state/api/`.
`systems/worldSimulation.ts` (the work is in `systems/world/`) runs the wrestlers and stables the player does not
control.

A new `SaveData` field gets a default for a new game in `createDefaultSave` (`systems/state/defaults.ts`). Never
write code to repair, migrate or keep old saves working.

## Moves

**Current (#618, #622):** the target is one typed file per move (`plan-move-editor.md` and `move-file.md`).
`moves/<id>.json` carries the rules and posed hit, miss and blocked results; `src/data/moveFile/` owns the typed
format, schema checking, sampling and catalogue. `scripts/move-bundle.mjs` generates the bundled move list, and
`loadMatchMoves` in `src/ui/importMoves.ts` loads and validates the files at startup and accepts imports from the
title screen. Imports override the matching bundled move on this browser; the checker protects the catalogue.
`data/moves/index.ts` checks `matchFiles` before the old map. For a move with a file, match selection offers it only while
Ready; a Draft file hides an older move of the same ID. Do not hard-code a new move that has a file or auto-promote drafts.

`MoveStage` sends the chosen file result to `ModelMoves` and `pairRenderer`;
`src/scenes/three/fromFile/matchPlayback.ts` shares the sampler and poser with the editor. The pair renderer draws
both men and the authored props; the outer match stage handles the arena, ringside actors and presentation.

The old `data/moves/format.ts`, `library.ts`, `real/`, `threeDOnly.ts` and `edits.json` still build a legacy map
for moves without files and older callers. The price and odds of landing a move are in `systems/moveRules.ts`.
This is transitional code, not a second place to author a file move.

## Where new behaviour goes

A new file with one job, wired in with a line or two. `pnpm check` fails on a `src/` file over 400 lines, and
on an older big file that grows (`scripts/file-size-baseline.json`).

| You are adding                                    | Put it in                                                                           |
| ------------------------------------------------- | ----------------------------------------------------------------------------------- |
| A rule with no drawing in it                      | `systems/`, with a test in `tests/`                                                 |
| Something that reads or changes the save          | `systems/state/`, a function given the state it needs, and a method in `state/api/` |
| Something a wrestler can do in a match            | a module in `scenes/battle/`, an entry in `menu.ts` and one in `actions.ts`         |
| A match figure: a price, damage, chance or timing | `scenes/battle/tuning.ts`                                                           |
| Something on the map                              | a module in `scenes/dojo/`                                                          |
| A modal                                           | a file in `ui/screens/` and a line in `ui/screens/modals.ts`                        |

`vendor/web-kit/` is not edited. Characters are painted art, never drawn in code.

## What checks what

- `pnpm check`: TypeScript typecheck, Oxlint, file-size limits and the Vitest suite. Tests cover rules, saved
  state and numeric move/editor behaviour, but do not establish the appearance of the real roster or a viewport.
- CI also checks changed-file formatting, runs the Blender validator's synthetic unit tests, builds the game and
  drives its phone-size career path (`tools/playtest/career.mjs`). It does not run Blender on the runner.
- A change to a screen is looked at by eye at 390x844 and 844x390.
