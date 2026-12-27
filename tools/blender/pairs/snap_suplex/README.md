# Snap suplex average-only compiler proof (#273/#275)

This is an actual compiled result of 16 individually generated, manually reviewed headless paintings. The source is preserved under `originals/`; the registered working-resolution images are under `paintings/`; their matrices, landmarks, SHA values, and provenance are in `painting-provenance.json`. The #273 worker exported `keyposes/` from main 8e97ba7c using `keyposes.py --scale 1 --keys 0,11,16,19,21,24,27,35`, because scale 3 exceeded this computer's memory. This is the same orthographic geometry at its native 380×260 pixels; no altered choreography or fabricated masks. All 24 actual PNGs (solo A/B and combined red/blue IDs) plus keys.json are included for reproducibility.

The actual compiler passed every registration and ID overlap check; the full run was repeated with identical pack and metadata. The average-only pack is 227,861 bytes, SHA-256 `dee4019de103dc5dcd79be2f025d0f4534c67511a311dd474b2e18f7f15f3056`. 18 local compiler/writer/geometry tests passed. Key times [220,587,753,853,920,1020,1120,1387] ms; per-picture scales [1,1,1,1,1.083,1.475,1.698,1.704]. Registered painted silhouette spill at most 0.041. All 16 actual PNG blob SHAs were checked before local compilation.

## Reproduce from this branch

```sh
uv run tools/blender/build_pair.py \
  tools/blender/pairs/snap_suplex/keyposes \
  tools/blender/pairs/snap_suplex/paintings /tmp/snap-pair-preview
sha256sum /tmp/snap-pair-preview/snap_suplex_3d_average.bin
```

Use a fresh output directory. The [body-only preview](preview/preview.png) is a real paired-layer composition with no heads. It shows the eight selected poses; it is not an owner-approved in-match rendering. [Metadata](preview/snap_suplex.json), [report](preview/preview-report.json) and [actual average pack](preview/snap_suplex_3d_average.bin) are staged here, not in the game's runtime asset directory.

## Remaining gate

1. The actual existing game pair renderer must be exercised against this average-only pack in an isolated development match. Runtime head orientation/attachment, headOver, foreground grip seams and both directions still need a real visual review. The empty production winners set means ordinary playtesting without an explicit development-only override would display the legacy move.
2. Other body builds need actual joint-preserving warps/repainting, real packs and metadata for all sixteen pair combinations. Average-only art cannot be relabelled as lean/heavyweight/giant.
3. Do not register this incomplete average-only pack or change the production winners set or move offer. Owner match visual acceptance precedes any activation.

No game source, shared Blender solver, dist, version, registry, production assets or availability was changed in this compiler/evidence stage.

## Development-only in-match demo command (not run in Dot cloud)

From an authenticated local checkout of this branch, use Node and the repository's pinned pnpm dependencies and Google Chrome:

```sh
pnpm install --frozen-lockfile
node tools/playtest/snap-pair-demo.mjs port all
node tools/playtest/snap-pair-demo.mjs land all
node tools/playtest/snap-pair-demo.mjs desk all
```

The harness builds an isolated bundle in memory, serves the exact staged average pack via the ordinary game asset URL on localhost, and sets the preview winner in this ephemeral demo instance only. It starts a new disposable Playwright context and actual BattleScene singles match; both combatants are average and unclothed (wrestling gear), with the actual snap_suplex MoveSpec scripted through the real MoveStage / PairPictures renderer. It exercises player direction, rival direction, and block. It asserts the real pack HTTP response and visible `pair_move` texture, observes clinch, inversion, impact, settle and blocked grab-only pictures, and checks mirroring. Screenshots land in the existing gitignored `tools/playtest/shots/` folder. A legacy fallback is a failure, not evidence.

This demo deliberately scripts the match-rendering outcome; it does not test combat balance or alter what moves the game offers. Production `winners.ts`, pair registry, index, renderer, game source and availability remain untouched. No deployment. The harness's JavaScript syntax was checked with `node --check`; the cloud checkout has no esbuild/Playwright dependencies and insufficient disk for a full game checkout, so a real match result and head-layer acceptance are still outstanding. Do not mistake the offline preview for the actual in-match demo. If the local demo fails, correct and re-run it before owner acceptance.
