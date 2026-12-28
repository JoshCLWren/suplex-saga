# 3D move viewer

`pnpm moves` opens a page of every built 3D move's clip in your browser, newest first.
It reads `tools/blender/positions.json` on each load, so a new move appears on reload with no hand editing.
`pnpm moves --no-open` only serves the page and prints its address.
