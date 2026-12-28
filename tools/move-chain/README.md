# Move chain editor

From the repository root, run `python3 -m http.server 8000` and visit
`http://localhost:8000/tools/move-chain/`. No build step or dependency install.
The catalog is `tools/blender/positions.json`: A and B body poses plus their relative
relationship. The editor only offers rendered clips with an exactly matching
start position. Removing or moving clips is allowed only if the remaining chain
is connected. Draft sheets without a committed spec/GIF remain cataloged but
cannot be previewed or exported.

Choose a first move and then add compatible moves. For a three-move example,
choose Blaze Chop, Elbow Smash, and Haymaker. Play reads the existing GIFs at
their encoded delay, with a 120 ms crossfade at joins; it does not pretend to
interpolate bones or resolve new positions. Export writes the name, pinned
move IDs and versions, and the N+1 position boundaries in order.
`chain-schema.json` records the structural contract; the editor also validates
actual catalog versions and continuity before downloading.

Positions are deliberately coarse semantic state, read from first and final
compiled pose steps, their authored sheets and recovery descriptions. In
particular, the snap and vertical suplexes end during A's recovery, the German
suplex starts behind B, the top-rope splash starts elevated, and the camel
clutch starts with B prone and A astride him. No implicit flip/get-up transition
is added. When adding a move or replacing its reviewed clip, update the
catalog's positions and version. The Vitest coverage checks every move file
and each pinned GIF; see `tests/move-chain.test.ts`.
