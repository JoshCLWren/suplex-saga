# Move editor

> This is the old editor. It is being rebuilt on move files (`docs/plan-move-editor.md`, #622).

A live 3D pose and timing editor for the built moves. Run it on this machine:

```sh
pnpm editor            # http://127.0.0.1:8001
```

Open any built move, scrub or play it, drag joints or move and turn a man, add and retime keys, borrow a
range from another move, then **Save**. On this machine Save writes `tools/blender/moves/<move>.sheet.json`;
a hosted copy downloads the same file instead.

Build the sheet into a move spec and gate it (Blender runs here):

```sh
node tools/move-editor/apply.mjs tools/blender/moves/<move>.sheet.json
node tools/move-editor/apply.mjs tools/blender/moves/<move>.sheet.json --gate
```

`assets/3d/match/wrestler.glb` is the rig and the built move clips the page plays. After a new move is built,
re-export it with:

```sh
blender -b tools/blender/wrestlers.blend -P tools/blender/export_gltf.py
```

`node tools/move-editor/_export.mjs <move>` writes that move's sheet to `/tmp` for a quick round-trip check.

To build the hosted copy (index.html and moves.json at the root, the editor under `tools/move-editor/`, and the
rig under `assets/3d/match/`), then upload that folder:

```sh
pnpm editor:hosted
```

