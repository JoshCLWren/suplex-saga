# Smoky Indie Hall: the first road booking

Beat the Chapter 1 gym ladder to open a three-bout singles card at Smoky Indie Hall. The highest-ranked distinct contenders other than the former gym champion are ordered by existing standings (model ID breaks ties). Upon first booking, the whole card locks. Losses retry; wins advance the card, and reloading cannot reroll it. Saves that already won the original road debut retain that win and receive the remaining two bookings. The gym rematch stays in the challengers disclosure; no new title, story manager, economy, or bonus payout. Completing the three bouts records the Chapter 2 milestone; further chapters remain unavailable until authored.

## Rebuild the venue

Run `node tools/ring/render.mjs indie-hall` with Chrome (or set `CHROME_BIN`). The gym remains the default argument. The hall uses the shared physical ring, projection, lighting, mat and all rope/post geometry. A separate source-authored Three group adds the timber bleachers, draped entrance, illuminated hall sign, rafters and house lights. Only the new base needs baking; front ropes and near posts keep their original files. On backdrop changes, update the hash-named file reference in `src/scenes/battle/arenaArt.ts`; do not commit extra screenshots or obsolete bakes. The house entrance is scenery, not a second playable room.

Sixteen distinct spectators from the existing 3D character catalogue sit in two occupied staggered rows on the bleachers, with the intervening benches clear to avoid visually overlapping heads. Seats, poses and clothing are fixed at bake time. Spectators cost no runtime draws, meshes or pack requests; the populated hall base is 467,868 bytes. The training gym stays empty.
