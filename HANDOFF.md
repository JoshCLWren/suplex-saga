# Handoff

Last updated December 23, 2026, at version 0.12.0. The task list is [issue #8](https://github.com/JoshCLWren/suplex-saga/issues/8).
"Ticked" there means seen working or covered by a test. "Built" means coded but never watched.

## What was happening when we stopped

1. **Gemini was painting 8 backgrounds in Pillowfort.** Nobody has collected or looked at them yet. They go in
   `assets/backgrounds/`: `room_dojo`, `room_streets`, `room_arena`, `room_jail`, `room_bank`, `room_grocery`
   (1536x1024), `arena_street` (2048x1152, no ring) and `arena_stadium_nopyro` (all `.png`).
2. **Double teams (24) and moving ropes (25) were next.** Only reading was done; no code was written.

## Do next, in this order

1. **Collect the art.** Open the Suplex Saga project in Pillowfort (signed in, in Chrome). Share, then Download
   project. Never press Publish, Update or Unpublish. Copy only the 8 new files. The project's game code there is
   old, so do not import it. Check: no people, no lettering, floor clear, doors where the order put them.
2. **Use it.**
   - Rooms: in `src/scenes/DojoScene.ts` each `build…Room()` draws flat shapes with `this.add.graphics()`. Replace
     those with the painting, stretched to the 960x640 world. Keep the `interactables`, the station labels, the ring,
     bag and rack images, and the jail bars. Move a label only if the painting puts the thing elsewhere.
   - Street fights: use `arena_street` as the backdrop.
   - Stadium: swap in `arena_stadium_nopyro`, re-run `uv run scripts/build-ropes.py`, then fire pyro from the
     turnbuckles at the start and the end only (39, 40).
3. **Double teams (24).** `executeTandemAttack` in `src/scenes/BattleScene.ts` is one generic rush called
   "DOUBLE TEAM SLAM". Give each a name and its own look, and show the name on the button before it is picked. Earned
   team moves in `src/systems/relationships.ts` play through `executeTeamMoveAnimation`.
4. **Ropes move when hit (25).** `ropesImage` and `frontRopes` in `BattleScene` are separate layers, but the same ropes
   are also painted into the background, so a wobble shows a double. Idea: have `build-ropes.py` paint them out of
   the background first.
5. **Watch what is built but unseen:** 8 tag slap, 11 run-ins, 12 humiliation, 14 star ratings (measure how rare 5 is),
   15 referee's distance, 16 elbow drop near the ropes, 17 crowns, 31 BODY button in the look editor, 46 no "Round".
6. **The biggest complaint left: 20 and 21.** Moves must visibly connect, and men must not overlap badly. Film real
   matches with `tools/playtest/acts.mjs`, look at the frame of impact, and fix the keyframes in
   `src/data/moves/library.ts`.
7. Then 22, 27, 32 to 34, 41, 45, 56, 57 and the cage part of 58.

## Known problems

- Smelling Salts cannot be used in tag matches. Idea: offer them on a downed man's skipped turn.
- The referee overlaps the wrestlers in street fights.
- The dojo ring on the map has its ropes drawn behind the wrestlers (`prop_ring`).
- Difficulty has not been measured since turns began to alternate (45). Battle royal odds are unmeasured too.
- Not built from the design doc: injuries carrying over, cops chasing after a jailbreak.
- The phone copy and the move editor pages on claude.ai are older than this version. Rebuild them with `pnpm build` and
  `node scripts/build-editor.mjs`, then republish to the same pages.

## How the owner wants it

- Gemini paints; code never draws characters. All wrestlers are male. No real wrestlers' names or likenesses.
- Show, don't tell. Every choice in a match needs an obvious animation of its own.
- No mini-games in matches, no rounds, no hard-coded names, no scattered magic numbers.
- Short updates. No pull requests left open.

## Checking work

`pnpm check` covers rules only. For anything on screen, run `pnpm build` and the scripts in
[tools/playtest](./tools/playtest/README.md) at all three sizes, and look at the pictures. In tests, never fix
`Math.random` to a constant: Phaser names textures with it.
