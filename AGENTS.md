# AGENTS.md

**Current December 31: 3D-only, playable gym first. Any authorized model (including Muse and Codex) can self-claim eligible typed moves and review different-model Drafts directly on the GitHub board; Dot is optional coordination, and Josh can authorize any coordinator to release. Follow [the model-neutral move authoring and delivery loop](docs/agents/move-authoring-loop.md). That runbook and the current issue priorities supersede retired Blender/painted move instructions below. See [move-file.md](docs/move-file.md) for the sole authoring format.**

Suplex Saga is a 16-bit pro-wrestling JRPG: TypeScript, Phaser 4, and an HTML overlay UI. Claude Code writes the
code here. Pillowfort (Gemini) only paints the art (Josh, December 26).

**Background agents running on this computer** (how to see, stop, change them): `docs/agents/background-agents.md`.
Call him Josh, never "the owner".
Never guess the time: run `date` before writing or saying any time or date.

**Agents taking work (dot, duet, Codex, any Claude):** `docs/agents/job-board.md` (lanes, claims, review, merge).

**This week (Dec 27):** Codex does most work, Claude the hard parts: `docs/plan-week-dec-27.md`. Moves are
changing to files: `docs/plan-move-editor.md` (#622). Josh decisions: `docs/decisions.md` (ask with multiple choice, record
the answer there).

**Start with `HANDOFF.md`:** what is in progress, what is unproven, and what comes next. Update it before you stop.

Skills in `.claude/skills/`: `order-art` (Gemini paints it), `watch-the-game` (see a change on screen) and
`ship-release` (merge, tag, wrap up). Any agent can read them as plain instructions.

`game-design.md` is the source of truth for intended behavior. Read the relevant section before
changing gameplay. It separates explicit rulings from proposals and open questions. Do not settle
an open question silently; ask. When a ruling changes, rewrite the text it replaces; never append a
new section that contradicts an old one.

## Commands

```sh
pnpm install
pnpm dev        # http://127.0.0.1:8000, rebuilds on page load (PORT overrides)
pnpm check      # typecheck + tests; run before every commit
pnpm format:check   # Prettier on the files you changed (CI runs it on every pull request)
pnpm build      # writes dist/bundle.js
```

The page loads Phaser from a CDN, so running the game needs a network connection.

## Layout

How the parts fit together and where new behaviour goes: `docs/ARCHITECTURE.md`.

| Path | Contents |
|---|---|
| `src/main.ts` | Boot, title screen, `window.game` debug handle |
| `src/types.ts` | Shared types, including `SaveData`. It re-exports `src/types/`, one file to a subject |
| `src/data/` | Roster, match builders, items, managers, style chart |
| `src/systems/gameState.ts` | `gameState` singleton: save data, booking, rewards, jail, promises |
| `src/systems/state/` | What `gameState` does, by domain (saves, roster, booking, jail, results and so on). `gameState.ts` keeps the data; `state/api/` holds the methods, which delegate |
| `src/systems/worldSimulation.ts` | NPCs, rival stables, betrayals, promise evaluation |
| `src/systems/matchRules.ts` | How matches are won: falls, tap-outs, throw-outs, escapes, rope breaks, disqualification, difficulty |
| `src/systems/moveRules.ts` | What a move costs, when it is allowed, how likely it is to land |
| `src/data/moves/` | Every move as keyframes and rules. `library.ts` holds the originals, `edits.json` the changes. Being replaced by one file per move (#622) |
| `src/scenes/Ringside.ts` | Managers on the apron |
| `src/scenes/RoyalBrawl.ts`, `src/systems/battleRoyal.ts` | Battle royal: spare men fighting, helping, breaking up |
| `src/systems/managerPlay.ts`, `src/scenes/managerOnMap.ts` | What a manager does at ringside and when; him walking with you |
| `src/systems/brawl.ts` | Fights on the map |
| `src/systems/heavyBag.ts`, `src/ui/heavyBag.ts` | Heavy bag rules and picture |
| `moves/`, `src/data/moveFile/` | Move files, one per move, and their types and checker. Guide: `docs/move-file.md`; `pnpm move:check` |
| `src/data/ringNames.ts` | Generated ring names (Faker). Never hard-code a wrestler's name |
| `src/data/banter.ts`, `src/ui/balloon.ts` | Speech balloons |
| `tools/playtest/` | Scripts that play the game in Chrome and take pictures |
| `src/scenes/battle/` | The rules and staging of a bout, one concern per file; each names the `BattleScene` members it may touch. A new menu choice goes in `menu.ts` and the table in `actions.ts` |
| `src/scenes/MoveStage.ts`, `src/scenes/stage/` | Plays a move: both men, held weapons, referee and camera |
| `src/systems/relationships.ts` | Pair chemistry and team moves |
| `src/systems/championships.ts` | Belt ownership and history |
| `src/systems/paperDoll.ts` | Assembles each wrestler from painted layers; pose numbers and neck anchors; fan and cop outfits |
| `src/systems/characterRenderer.ts` | Looks, palettes, randomizing, and the sprite textures built from them |
| `src/ui/screens/` | One file per screen or modal: its HTML and its listeners. A new modal is a new file and a line in `modals.ts` |
| `src/ui/createWrestler.ts` | New-game screen: look, name, stable and type |
| `src/ui/talk.ts` | Conversations: a large talking face, a short line, answer buttons |
| `src/ui/lookEditor.ts` | Part buttons in the new-game side panel; tapping the wrestler changes that part |
| `scripts/build-ropes.py` | Splits the painted ropes (`parts/ropes_*`) into the layers drawn over `ring_*_bare` |
| `scripts/build-doll.py` | Cuts `assets/sprites/parts/` into the layers in `assets/sprites/doll/` |
| `src/scenes/` | Phaser scenes: `BootScene`, `DojoScene` (whole overworld), `BattleScene` |
| `src/scenes/dojo/` | The overworld by job: rooms, crowd, what each man does in a frame, map fights, weapons, talking and player control |
| `src/ui/thumbstick.ts` | Touch movement stick. It sits outside `#ui-root` so HUD redraws cannot interrupt it |
| `src/ui/UIManager.ts` | All menus, HUD and gym minigames, as HTML over the canvas |
| `vendor/web-kit/` | Pillowfort's save and audio helpers |
| `tests/` | Vitest tests for game rules |

## Rules

- The painted art comes from Pillowfort. Never draw characters in code. After changing a sheet in
  `assets/sprites/parts/`, run `uv run scripts/build-doll.py` and commit `assets/sprites/doll/`.
- Men and women never fight each other. For now every wrestler, and anyone the player can fight or rob, is male;
  women appear only where nothing can target them. See section 2 of `game-design.md`.
- `dist/bundle.js` is generated from source by `pnpm build` (or served in memory by `pnpm dev`). Never commit or edit it. Vercel builds from source.
- Generated visual proof stays in ignored local paths. Commit compact text receipts and reference/media links; share rendered clips on the PR, in the conversation or via short-lived CI artifacts. See `docs/evidence/ARCHIVE.md`. Existing required legacy GIF fixtures and held source art are explicitly listed exceptions.
- `vendor/web-kit/` is not on npm. It was recovered from the bundle's source map. Do not edit it:
  keep it as Pillowfort shipped it.
- Keep imports as `phaser` and `@pillowfort/web-kit/*`; the build resolves those names.
- The `phaser` version in `package.json` must match the CDN version in `index.html`.
- Saves live under `suplex_saga_save_v2`. **Never write code to repair, migrate or keep old saves working** (Josh,
  December 27). A new `SaveData` field only needs a default for a new game.
- Match builders return `null` when a booking is impossible, with the reason in
  `gameState.lastBookingError`. Handle `null`; never substitute a jailed or duplicate wrestler.
- The battle command panel keeps one fixed height per screen size, because the ring art is fitted above
  it. If it grows or shrinks mid-match, the mat slides out from under the wrestlers.
- The overworld room fills the screen and the camera follows the player. Do not fill spare space with a copy of
  the room or shrink the room to fit between the menus.
- Moves are written as typed files (`docs/plan-move-editor.md`); add no new hard-coded move. #618 has landed:
  edit `moves/<id>.json` with its guide and schema. The game loads those files, offers Ready moves and hides Drafts;
  `src/data/moves/edits.json` is legacy for older callers, not a second authoring path. Josh and other agents edit
  move files, so check the diff and never overwrite their work.
- Matches have no timing mini-games. A move lands or misses on its price, conditions and situation.
- Match sides are fixed at the bell. Partners wait on the apron and tag in for their turns
  (`changeMen`): two turns each, then the next man. Do not add substitutions, or tags that let a
  beaten man's partner in for free.
- Every merge to `main` bumps `version` in `package.json` and gets a matching tag: minor for anything a
  player would notice, patch for fixes and upkeep.
- Every ask and loose end gets its own issue before you stop, not only chat or `HANDOFF.md`. Search first; #8 is the index.
- Keep files small: new behaviour in a new file with one job. `pnpm check` fails on any `src/` file over 400 lines and on
  older big files that grow (`scripts/file-size-baseline.json`).
- The code uses semicolons, single quotes and 2-space indents. Do not reformat files you are not
  otherwise changing; it buries the real diff.

## Verifying changes

Tests cover rules and saved state only. They do not cover scenes, layout, animation or menus, so
passing tests say nothing about whether a match looks right.

- Rules: add a test that fails before the fix.
- Scenes or UI: play it in a browser at 390x844, 844x390 and 1280x800. Check that wrestlers are
  on-screen and that every modal has a working exit.
- From the console, `window.game.startMatch('steel_cage')`, `window.game.goToRoom('jail')` and
  `window.game.state` skip the walking. See `src/main.ts` for the other options.
