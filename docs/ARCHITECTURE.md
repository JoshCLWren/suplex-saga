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

`systems/` is meant to stay free of `scenes/` and `ui/` so tests can run rules without a game on screen, but
it already imports from both: `characterRenderer.ts` (model sheet, hands), `wrestlerPortraits.ts` (model sheet,
faces), `moveRules.ts`, `climbChance.ts`, `damage.ts` and `floorFight.ts` (battle tuning). `data/roster.ts` does
import from `systems/`, to dress the wrestlers. Do not add more such imports.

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

**Changing (#622):** every move is becoming one typed file, see `plan-move-editor.md`. Today:

A move file is keyframes plus rules (`src/data/moveFile/`, `moves/*.json`). `src/main.ts` calls
`loadMatchMoves()`, which bundles `moves/*.json` into `suplex:move-folder` and loads them into `matchFiles`
(`src/data/moveFile/catalogue.ts`); `unitRules.ts`, `strikes.ts` and `MoveStage.ts` play the ready files, and
`data/moves/index.ts` checks `matchFiles` before the old moves.

The older game moves are still built in `data/moves/index.ts`: the originals in `library.ts`, with the newer
keyframes in `real/`, and then the changes saved from the move editor (`edits.json`) laid on top. The price and
odds of landing a move are in `systems/moveRules.ts`.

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

- `pnpm check`: types, lint (oxlint), file sizes and the tests. The tests cover rules and saved state, not
  layout or animation.
- CI also runs the Blender tools' tests, builds the game and plays it at phone size
  (`tools/playtest/career.mjs`).
- A change to a screen is looked at by eye at 390x844 and 844x390.
