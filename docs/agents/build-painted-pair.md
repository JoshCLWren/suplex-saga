# Snap suplex paint-over compiler (offline preview)

This implements the average/average compilation stage of #273 and #275. It deliberately does **not** replace the in-game snap suplex, register a move, change `PAINTED_WINS`, or produce the other three body builds under false names. The pilot must be reviewed before activation.

## Inputs

Export the agreed frames from a copy of the current Blender rig:

```sh
blender -b /tmp/snap.blend --python-exit-code 1 -P tools/blender/keyposes.py -- \
  --move moves/snap_suplex.json --keys 0,11,16,19,21,24,27,35 --out /tmp/snap-keys
```

The directory contains `keys.json`, `A_k000.png`, `B_k000.png`, `AB_k000_ids.png` and their seven corresponding frame sets. Do not use the paired preview image as a substitute for the exact ID export.

For each role/frame create a **solo headless** painting using the approved paint-over style. The painting input directory must contain those sixteen PNG names (A/B only) and `registration.json`:

```json
{
  "paintings": {
    "A_k000.png": {
      "reviewed": true,
      "headless": true,
      "landmarks": [
        [[200, 140], [440, 180]],
        [[140, 300], [400, 320]],
        [[250, 630], [480, 600]]
      ]
    }
  },
  "headOver": [],
  "headOverReviewed": true
}
```

The example shows the shape, not real registrations. Include all sixteen entries. Each pair maps a point in the painting to the matching export point (neck stump, wrists, knees, boots). Choose at least three non-collinear spaced landmarks; more points expose drift. If the painting has already been manually registered and visually checked against the export at the exact same pixel dimensions, use `"landmarks": []`. An identity transform is never inferred solely from matching dimensions. Keep the true painting files and reviewed registration metadata as reproducible inputs. The painter's magenta background is removed; alpha is preserved otherwise. Reject paintings with incorrect anatomy or an unrepresentable hidden/rear head rather than baking in a generic face.

`headOver` is a reviewed list of zero-based picture indices for B's head composition order. It is not guessed from bone depth. The compiler validates silhouette proximity and landmark residual, and rejects clipped, mirrored, excessively distorted, missing or mismatched inputs. The first stage supports reviewed affine registrations only; if a painting's wrists/ankles require nonlinear corrections, correct/repaint that input before compiling.

## Compile and inspect

```sh
uv run tools/blender/build_pair.py /tmp/snap-keys /tmp/snap-painted /tmp/snap-preview
```

Choose a fresh output directory. The compiler emits `snap_suplex_3d_average.bin`, `snap_suplex.json`, `preview.png` and `preview-report.json`. It reuses the shared pair writer and region classification. A/front use complementary masks of the same registered A pixels. The combined red/blue ID pass determines A foreground in the exact average-pair overlap; no B pixels are copied to A's front. It applies the existing geometry transforms to the registered layers and metadata, preserves eight key times, centres and per-picture scale, and stages the existing six-payload pack format. The body-only preview is not a match demo and is not proof of head attachment.

```sh
uv run --with pillow --with numpy --with scipy python -m unittest discover \
  -s tools/blender/tests -p 'test_*.py'
```

The ordinary CI tests also check metadata without art libraries. With art dependencies installed, the tests create synthetic headless shapes, an exact combined ID pass, verify registration and complementary masks, decode the binary pack, and compare two complete output packs byte-for-byte.

## Still required before game availability

- Review the actual generated art in the average/average preview and correct all neck/hand/boot alignment and front-layer seams. Exact overlap ownership alone is not enough for mixed body builds or head clipping.
- Derive/repaint the other builds with joint-preserving warps, verify all sixteen pair combinations, and stage their real packs and index entry with the shared writer. Do not register a move with incomplete builds.
- Show the owner an actual match in an isolated demo branch/runtime: clinch, inversion, impact, settle, both directions, lean/giant and giant/lean, and blocked strike/failure path; verify 390×844, 844×390 and 1280×800.
- Only after owner acceptance update the registry and move availability in a separate reviewed change. There is no such activation here.
