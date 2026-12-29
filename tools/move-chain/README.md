# Move builder

> Being merged into the new move editor (`docs/plan-move-editor.md`, #620).

From the repository root, run `python3 -m http.server 8000` and visit
`http://localhost:8000/tools/move-chain/`. No build step or dependency install.

`pieces.json` cuts every built 3D move into **pieces**: a frame range of one clip that goes from
one position to another. Positions are named body states read from the built frames and sheets:
`standing_facing`, `standing_behind`, `clinch`, `waist_lock`, `across_chest`, `inverted`,
`inverted_released`, `over_shoulder`, `bridge`, `grounded`, `face_up_flat`, `face_down_flat`,
`seated_chin`, `top_rope`.

Pick a start position, then a piece that leaves it. The editor shows every position reachable from
where the chain ends and which move each piece is cut from, and keeps going until you stop. Play
loads and decodes every piece before playing the first, then plays only each piece's frame range at
the GIF's own delay.
Export writes each piece's move id, version and frame range plus the positions in order.

Joins are position-compatible, but two pieces that share a position do not have identical poses,
so the animation jumps at a join. This is a preview, not a rendered move.

`tool/move-chain/chain-schema.json` records the export contract. `tests/move-chain.test.ts` checks
that every piece range is inside its clip, that the clip is the built version, and that every join
is position-compatible. Adding a move: add its version and clip under `moves` and its frame-range
pieces under `pieces` in `pieces.json`, and update `tools/blender/positions.json` as before.
