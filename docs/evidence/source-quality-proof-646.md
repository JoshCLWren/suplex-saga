# Source-quality model proof (issue 646)

This is the narrow two-fighter proof, not a converted roster, a new Ready move, a phone match,
or a claim of owner visual approval. The exact game source used for the browser proof was
`bd411431a7098a86d0186d23a32a5928ee72f836`. No models or asset packs are committed on this branch.

## Actual source files

Download **Model only** (not the small web copy or animated file) on the live source pages:

- [Kojiro Sakamoto](https://opengame.io/gcd/kojiro-sakamoto)
- [Tane Whakatau](https://opengame.io/gcd/tane-whakatau)

These are owner-selected adult wrestler candidates. Both files were downloaded from the official
site and checked as self-contained GLB v2 with 52 Mixamo joints, one skin, one mesh, one material,
and three textures. [OpenGame licence](https://github.com/opengamehq/game-character-database/blob/main/LICENSE.md)
permits use in games, not standalone redistribution. Do not commit the original download or
distribute a separate asset collection.

| Exact downloaded source |      Bytes | File triangles by index accessor | Colour     | Normal     | ORM        |
| ----------------------- | ---------: | -------------------------------: | ---------- | ---------- | ---------- |
| Kojiro                  |  9,963,832 |                          144,786 | 4096² JPEG | 2048² JPEG | 2048² JPEG |
| Tane                    | 10,482,736 |                          178,152 | 4096² JPEG | 2048² JPEG | 2048² JPEG |

SHA-256 for these particular source versions:

- Kojiro: `916b86f51866e54973b871843d88942e5735bc80481d7dcb6cf289c4a818c360`
- Tane: `d60b839e4550557faf9ff1187dc2d5a554803ffe4dd39b3a61a1c6c62524f3f8`

The material references the colour map for base colour, normal map, packed metallic/roughness
and occlusion channels (occlusion strength 0.8). The website triangle labels are slightly
different from the index-accessor counts; the table reports the downloaded bytes.

## Offline adapter

```sh
python tools/roster/preserve.py --src /path/kojiro-source.glb --out /path/kojiro-preserved.glb
python tools/roster/preserve.py --src /path/tane-source.glb --out /path/tane-preserved.glb
python -m unittest discover -s tools/roster -p test_preserve.py
```

The only changes are aliasing the 52 Mixamo joint names to the file poser's names and wrapping
the original +Z-facing scene in a +90° Y rotation, moving mesh and skeleton together. No vertex
retargeting, normal recomputation, skin-weight edits, material substitution, welding,
decimation, texture resizing, or recompression. The adapter rejects animated, incomplete,
unexpected/duplicate-joint and multi-skin/scene input rather than silently guessing.

Both adapted files have **identical BIN chunks** and identical material, texture, image,
mesh, accessor, buffer-view and skin JSON to their respective original. They are 9,963,248
and 10,482,152 bytes. The preserved names/axis convention matches the existing procedural
and file posers. New native body measurements work without hard-coded character values:
all 16 measured proxy parts were obtained from each adapted mesh.

## Actual renderer comparison

For comparison only, the exact original files were also run through the existing
`tools/blender/convert_opengame.py` (Blender 4.3.2), **before** the additional
`tools/roster/shrink.py` 512px stage. The converter reduced Kojiro to 29,960 and Tane to
29,994 indexed triangles, selected only the colour texture and substituted a matte material.
The later shipping shrink is still more destructive and was not reproduced here.

An isolated local Chromium WebGL harness loaded both versions with Three 0.170.0, posed the
existing Body Slam file's hit at 0.00, 1.35, 2.88 and 4.30 seconds using the exact
`Skeleton`, `rosterMeasurements` and `filePlayback` code, plus an independent procedural
`Poser` standing pose. Both versions used the same orthographic camera and production three
lights. All five side-by-side screenshots were inspected; source PBR preserves the recognisable
clothing, face, tattoo and joint details better, while retaining the source shape. No page
errors. The source quality is not a remedy for authored move faults: the Body Slam impact
still visibly puts the defender's torso through the ground in both versions.

Software-rendered local cold load + measure was roughly 1.1 seconds for the old converter
pair, 2.8 seconds for the full source pair; not production transfer timing or mobile hardware
memory proof. Source joint height estimates are Kojiro 1.718 m and Tane 1.688 m; the existing
height-only classification would label Tane small despite his heavyweight physique. A later
size/fit decision must handle honest proportions and game archetypes explicitly.

## What remains

- No change to the current 421-entry shipped pool or pack layout. Both selected IDs still need
  curated game/editor asset registration (separate roster lane).
- Darius Mistry is the confirmed official referee candidate but has not been downloaded/rendered
  in this proof. Referee and manager behavior are separate from the wrestler-quality adapter.
- Do not run legacy baked clips on these aliases: names alone cannot guarantee compatibility
  with their old reference skeleton's bind lengths. File pose and procedural pose were tested.
- Prove the actual integrated 390×844 full match, desktop/landscape and editor manipulation,
  then measure actual device transfers/cache/repeat performance and memory before evaluating
  any optimization. A paired software WebGL harness does not satisfy those acceptance boxes.
