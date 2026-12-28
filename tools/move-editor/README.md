# Move builder

From the repository root, run `python3 -m http.server 8000` and visit
`http://localhost:8000/tools/move-chain/`. No build step or dependency install.

`pieces.json` cuts every built 3D move into **pieces**: a frame range of one clip that goes from
one position to another. Positions are named body states read from the built frames and sheets:
`standing_facing`, `standing_behind`, `clinch`, `waist_lock`, `across_chest`, `inverted`,
`inverted_released`, `over_shoulder`, `bridge`, `grounded`, `face_up_flat`, `face_down_flat`,
`seated_chin`, `top_rope`.

Open any built move from the list to load it as its sequence of pieces. Pick a start position to
build from scratch instead. The editor shows every position reachable from where the chain ends and
which move each piece is cut from. Remove a piece, swap it for another piece that still joins its
neighbours, or add a piece before piece 1 or after any piece. Play loads and decodes every piece
before playing the first, then plays only each piece's frame range at the GIF's own delay.
Export writes each piece's move id, version and frame range plus the positions in order. If the
chain was opened from an existing move, export records that move's id as `origin`.

Joins are position-compatible, but two pieces that share a position do not have identical poses,
so the animation jumps at a join. This is a preview, not a rendered move.

`tools/move-chain/chain-schema.json` records the export contract. `tests/move-chain.test.ts` checks
that every built move loads as a valid chain covering all its pieces, that every piece range is
inside its clip, that the clip is the built version, and that every join is position-compatible. Adding a move: add its version and clip under `moves` and its frame-range
pieces under `pieces` in `pieces.json`, and update `tools/blender/positions.json` as before.
