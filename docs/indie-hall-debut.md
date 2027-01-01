# Smoky Indie Hall: the first road booking

Beat the Chapter 1 gym ladder to get a singles road date at Smoky Indie Hall. The highest-ranked rival other than the former gym champion gets that date (model ID breaks ties). The card locks on booking; losing, reloading or a different rival winning off screen does not change it. The gym rematch and training stay available. A road victory completes the debut once; it does not award a title, new currency or a bonus payout. This is one road match, not a whole second ladder.

The ordinary singles builder provides the real current rival and existing purse/XP, availability checks and indie 20-count. A dedicated marker on this booking selects the hall; legacy gym bouts already use the indie rules too, so their background key alone is **not** a selector.

## Rebuild the venue

Run `node tools/ring/render.mjs indie-hall` with Chrome (or set `CHROME_BIN`). The gym remains the default argument. The hall uses the shared physical ring, projection, lighting, mat and all rope/post geometry. A separate source-authored Three group adds the timber bleachers, draped entrance, illuminated hall sign, rafters and house lights. Only the new base needs baking; front ropes and near posts keep their original files. On backdrop changes, update the hash-named file reference in `src/scenes/battle/arenaArt.ts`; do not commit extra screenshots or obsolete bakes. The house entrance is scenery, not a second playable room.

Sixteen distinct spectators from the existing 3D character catalogue sit on the bleachers. Seats, poses and clothing are fixed at bake time. Spectators cost no runtime draws, meshes or pack requests; the populated hall base is 474,315 bytes. The training gym stays empty.
