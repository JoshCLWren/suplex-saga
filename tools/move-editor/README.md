# Move editor

One page, three places to run it. Save goes wherever that copy can keep things.

| Where | How | Save writes to |
|---|---|---|
| This machine | `pnpm editor`, then http://127.0.0.1:8001 | `src/data/moves/` (commit the change) |
| Any static host | `pnpm editor:build`, serve `tools/move-editor/dist/` | the browser; **Notes → Download all my changes**, then `pnpm editor:import <file>` |
| claude.ai | https://claude.ai/artifact/QeaX7EkQyTyLxfu9RzYUA7 | that page's `moves` collection |

`HOST=0.0.0.0 pnpm editor` lets other devices reach it. Anyone who can reach it can change the game's moves, so only
do that on a network you trust.

The copies do not sync with each other. Each starts from the moves in the game when it was built, and whichever save
is later wins. After `git pull`, restart `pnpm editor` and reload.

**Bend** moves a limb inside a pose: cut a loop round it, tap its joint, drag to bend. The limb is cut on every step
in that pose, each step sets its own angle, and it swings between them. A limb is a flat piece of the painting, so
there is nothing underneath it: small bends look best.

Scripts and agents can make the same edits as the buttons with the functions in `edit.ts`.
