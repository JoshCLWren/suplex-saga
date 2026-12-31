# Arena file: the authored training ring

`arenas/gym.json` is the current gym's single authored arena presentation profile. It uses the same typed schema/checker pattern as move and neutral pose assets. `arenas/arena.schema.json` is generated, not maintained separately.

```sh
pnpm arena:check
pnpm arena:check arenas/gym.json
pnpm arena:check --schema > arenas/arena.schema.json
```

The checker rejects unknown or missing fields and impossible relational dimensions, rope order, pads, clip planes, projection, material weave, and duplicate layer/fixture identifiers. The same runtime reader rejects invalid data rather than silently substituting a second set of defaults.

- `view`: logical output image and a reference rectangle on the mat; this is the stage-coordinate calibration, not physical outer dimensions.
- `model`: actual platform, posts, ropes and turnbuckle dimensions, metres. `details` specifies smaller modeled pieces, trim, thread and rope ties.
- `camera`: existing perspective settings and phone/desktop framing parameters. Projection, camera fitting, clearance and placement algorithms remain typed code, not authored keyframes or duplicate numeric tables.
- `layout`: existing ringside visual anchors and foreground rope transparency. `art` identifies the reviewed immutable, generated 3D layer PNGs.
- `materials`, `lighting`, `backdrop`: approved woven mat, red/white/blue ropes, pads, steel posts, apron, gym lighting and actual decorative box geometry.
- `authoring`: compatibility coordinate frame for existing move files and editor ring guides. This is not a second physical arena. The game maps the authored corner/rope coordinates into the projected real stage; changing this subsection independently would change existing moves' meaning.

For a new geometry or material revision, edit the data, check it, then use the existing real Three.js generator (`node tools/ring/render.mjs` with its normal browser setup). It writes content-addressed layer files. Inspect the generated result with actual source-quality models in ring, on phone, through ordinary exchange and corner/dive paths before advancing the three `art` file links and the recorded geometry regression hash. Do not change the immutable generated assets without that visual proof. The exact same profile feeds generator, game stage, native rope/contact placement projection and editor ring guide. Non-gym retired/other venue profiles are not changed by this extraction.

## Extraction parity receipt

Baseline `7804e2fa` and this extraction produced identical CPU serialized scene/viewport fingerprints (96,132 bytes each). Geometry/material SHA256 over the 110 ordered mesh records and three actual lights is `d41e870389990587e6a4702b6dced7556f6d27700f38c5570163bea04088bc44`: mesh transforms, geometry index/position/normal/UV arrays, real material/light values, canvas texture bytes and repeats. Also identical: projection scale/elevation/target/distance/FOV, corner/rope positions, actual far turnbuckle, side-rope/floor samples, existing move-space targets, editor native guides and match turn. `tests/arenaSpec.test.ts` verifies this immutable baseline hash. Existing assets and asset hashes are not regenerated or altered by this data extraction. The indie matBottom expression differs from its old literal by one floating-point rounding bit (0.9299999999999999 instead of 0.93); projected pixels unchanged.

This is a data/schema-only parity slice, not a new ring or another visual approval. The existing slightly rectangular training ring stays in service. A real square ring variation requires separately reviewed projection/geometry, animation room, actual 390×844 full match and dive evidence; it must not shrink or normalize individual wrestlers to accommodate a new background.
