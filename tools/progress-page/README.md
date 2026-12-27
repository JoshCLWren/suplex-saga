# Progress page

The owner's show-off page: each move's painted 2D version beside its 3D version, and a tally of moves rebuilt.
claude.ai artifact slug `41453f63-4498-4e1d-814e-6adbca83510c` (private; the owner shares it).

When a 3D move ships, update it: add the move to `moves` and its count to `families` in `index.html`, make
`<move>.gif` (the gate's evidence GIF) and `<move>_2d.gif` (`film_gif.py`), then publish all changed files to the
same slug (read its live version first). The GIFs are not committed here; they are in `docs/evidence/blender/` and
rebuilt from the game.
