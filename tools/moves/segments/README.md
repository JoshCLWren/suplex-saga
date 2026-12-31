# Decompose moves without changing how they play

Run from the repo root (the destination argument is optional; omit it for the short catalogue):

    pnpm exec esbuild tools/moves/segments/cli.ts --bundle --platform=node --format=esm --outfile=node_modules/.cache/segments.mjs
    node node_modules/.cache/segments.mjs /tmp/suplex-segments

For each Ready move and each Draft containing hit, miss and blocked poses, the tool emits a move-tree source, any explicitly required libraries, and an inventory of phase boundaries. Before emitting, the real tree compiler must recreate the entire checked Move exactly, including timings, both wrestlers, hit/miss/blocked, held-loop metadata, support/grip ranges, prop intervals, and size overrides. No canonical file changes, Draft promotion or retargeting occur. To edit the generated Headbutt, start with:

    pnpm move:tree check /tmp/suplex-segments/headbutt/tree.json /tmp/suplex-segments/headbutt/library-0.json

Phases are labelled sections, not claims that two movements are interchangeable. Hit boundaries are curated from named keys. On other outcomes only explicitly recognized landmarks and authored events split the sequence; keys that cannot be classified stay together. A new complete move is included automatically even before its boundaries are curated.

**Actual reuse.** Quick Jabs and Headbutt include the same standing entry. A named pose supplies the base; Headbutt replaces the complete left/right hand fields of each man and inherits the remaining fields. Moonsault and Shooting Star Press share multiple identical named key, time and easing sequences, but bind separate joint poses to those slots. A mismatching phase is never silently retimed. Identical pair poses and identical local timelines within a move are interned. Distinct authored body trajectories are kept even if their phases are both called “lift.” Source extraction keeps original seconds (segment offsets zero); move-tree itself supports explicit offsets when authoring new clips. Generated files are inspection or editing outputs, not a second hand-kept source of game data.

**Checking joins.** Each entry/exit has the source key and both bodies including foot/hand targets, body-relative orientation, and hip coordinate frame. Active grips/supports and props use inclusive authored ranges. Protected keys include impact, hold, loop start, prop angles, contact edges and per-casting overrides. Incoming/outgoing root velocities are *interval averages*, not instantaneous tangents; they are absent where there is no neighbour and null across a coordinate-frame change. A named support is an authored claim, not proof of ground contact. For a particular size pairing use its resolved poses; the default inventory records base poses and explicitly lists applicable overrides. Equal labels, equal end stances or matching mean velocities alone do not establish physical compatibility. The agent selecting a join must resolve to the same stage/world frame and check both characters, anchor continuity and intervening geometry. Nothing here replays, blends or physically certifies a join.
