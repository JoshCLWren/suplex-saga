# Native walk versus one Ajian BVH

**Recommendation.** Keep the native approach in production. Use the sampled Ajian directions as an offline starting point for a richer step cycle. Before adoption, solve support windows against measured boot surfaces, preserve ankle orientation at contact, and test a shorter distance and a turn. The smoother swing here comes with visible boot pitch, near-mat travel and below-floor samples. There is no turn, stopping or seam proof.

## Reproduce from the project root

Only the upstream motion file is needed. Keep it outside the repository. The CLI checks the exact input hash before parsing. It prints JSON including hashes, all per-frame samples and summaries. Exit 0 means measured, exit 2 reports unavailable or invalid input. Tests do not download anything.

```sh
work=$(mktemp -d)
curl -fLsS https://raw.githubusercontent.com/Ajian-Motion/ajian-motion/f2fcfedcf6abe4a17a82ee0635134a606dac328e/Motions/BVH/move/firstwalk.bvh -o "$work/walk.bvh"
pnpm exec esbuild tools/experiments/walk-probe/probe.ts --bundle --platform=node --format=esm --packages=external --outfile=node_modules/.cache/walk.mjs
node node_modules/.cache/walk.mjs "$work/walk.bvh" > "$work/first.json"
node node_modules/.cache/walk.mjs "$work/walk.bvh" > "$work/repeat.json"
cmp "$work/first.json" "$work/repeat.json"
node -e 'for (const {model,name,metrics} of require(process.argv[1]).runs) console.log(model,name,metrics)' "$work/first.json"
pnpm exec vitest run tests/walkProbe.test.ts
```

[Ajian's license map](https://github.com/Ajian-Motion/ajian-motion/blob/f2fcfedcf6abe4a17a82ee0635134a606dac328e/NOTICE.md) covers project motion examples and standalone generated BVH under MIT. Retain the [notice](https://github.com/Ajian-Motion/ajian-motion/blob/f2fcfedcf6abe4a17a82ee0635134a606dac328e/LICENSE) if redistributing. No Ajian character or asset is needed beyond the motion. [Stride](https://patch.gg/jakey/stride) is also MIT. Inspected git.patch.gg/jakey/stride.git at 26beb5d3061a98e4934db0aeba6e97ba8f402299, including LICENSE, core.js and src/gaits.js. Its gaitClip reads actor clips, rate and travel state. Ajian allowed direct use of the existing Three BVHLoader without bringing a second character controller or fitting system into the experiment. Stride was not executed.

## Measurement

- The [format](https://github.com/Ajian-Motion/ajian-motion/blob/f2fcfedcf6abe4a17a82ee0635134a606dac328e/docs/FORMAT.md) uses centimetres in BVH, +Z forward and +X right. Sample the source skeleton at every key. Map eight world segment directions to the sheet Pose's forward/up/out convention, plus sagittal lean and horizontal root displacement. The target retains its own segment lengths, grounding and sheet yaw. No vertical root transfer, finger animation, ankle rotation transfer, joint twist reconstruction or new gameplay movement.
- Each run starts from a freshly parsed source-quality GLB. Both paths use the game's Poser. Native uses walkFrame and poseFor at the 120 ms nativeApproach cadence, with linear root travel matched to the source's net forward distance. This isolates the cycle on a controlled path. It does not measure a specific battle route or its camera.
- SoleSurface measures actual skinned boot minima. A contact candidate means absolute minimum height within the physical checker's 30 mm floor tolerance, used symmetrically as a proximity band here. It does not establish force or a locked foot. meanNearStep is horizontal ankle travel per consecutive pair inside this band. maxDrift starts at each window's first ankle position. Native stays within the band for the whole walk, so its window spans the entire track. Do not interpret this as six metres of planted slip. Null means no consecutive evidence.
- maxKneeStep is the largest change of unsigned knee bend between adjacent samples. maxArmStep measures upper-arm direction change. Sampling the native hold-and-swap cycle alongside a 60 Hz source necessarily favors the latter on these two metrics.

## Local receipt

301 samples per path, 5 seconds, 5.872 m horizontal net pelvis travel. No sample had both feet outside the band. Pairs below are left/right. All values rounded.

| Rig and path | Near frames | Mean near step mm | Lowest mm | Peak knee step ° | Peak arm step ° |
| --- | --- | --- | --- | --- | --- |
| Kojiro native | 301/301 | 42.4/42.3 | 5.0/5.9 | 30.8/30.8 | 17.4/17.4 |
| Kojiro Ajian | 166/190 | 5.7/5.4 | −16.6/−18.4 | 6.5/6.2 | 1.7/1.3 |
| Tane native | 301/301 | 41.8/41.7 | 10.4/6.9 | 30.8/30.8 | 17.4/17.4 |
| Tane Ajian | 170/198 | 7.6/7.6 | −26.0/−22.8 | 6.5/6.2 | 1.7/1.3 |

Ajian maximum within-window drift was 247/251 mm for Kojiro and 325/377 mm for Tane. Two independent Node runs produced byte-identical JSON (SHA-256 451821c3fe4a2b260b8727c9e37a16614437a90cf0ba024a1ce6b1aea822e341). A local untextured mesh contact sheet sampled indices 0, 10, 20, 30, 40 and 50 with horizontal travel removed. The report is reproducible without that separate rendering step.
