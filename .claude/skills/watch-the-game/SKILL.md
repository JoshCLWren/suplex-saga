---
name: watch-the-game
description: See Suplex Saga running and judge whether a change looks right. Use after any change to scenes, moves, menus or art, and before ticking anything visual off the checklist.
---

# Watch the game

Passing tests say nothing about how it looks. The owner judges what is on screen.

1. `pnpm check`, then `pnpm build`. The scripts load the built bundle.
2. Pick a script from [tools/playtest](../../../tools/playtest/README.md). Set `GPU=1`. Run all three sizes at once
   (`port`, `land`, `desk`), but never more than three browsers.
3. **Open the pictures and look at them.** Pictures are in `tools/playtest/shots/`. "No errors" is not a pass.
4. For a move, look at the frame of impact. Are they touching? Is anybody floating, backwards or hidden?
5. Close an issue only for what you saw working or a test covers. Otherwise leave it open and comment "built".

To reach a new screen, copy a script: they all start a new game the same way, then use `window.game.startMatch('tag')`,
`window.game.goToRoom('jail')` or `window.__ui.openModal('train', { station: 'squat_rack' })`.

Traps:

- Never fix `Math.random` to one value. Phaser names textures with it and crashes. Use a narrow changing range.
- Recruiting needs `gameState.data.cash = 9999` first, and the man may be in jail.
- `act` scripts can finish before a rival's turn does. Raise `GAP` or `N` to film longer.
