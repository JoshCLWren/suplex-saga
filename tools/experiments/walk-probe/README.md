# Native walk versus one Ajian BVH

**Recommendation.** Keep the native approach in production. The opt-in corrected candidate removes most floor error while preserving the entire pelvis trajectory. The ball of the foot travels less during inferred plants, but the ankle moves farther and peak knee changes increase compared with the uncorrected source. Review the boot roll and transition timing before adoption. No turn, stopping or seam proof.

## Reproduce from the project root

Only the upstream motion file is needed. Keep it outside the repository. The CLI checks the exact input hash before parsing. It prints JSON including hashes, all per-frame samples and summaries. Exit 0 means measured. Exit 2 reports invalid input, unavailable support evidence or a failed correction. Tests do not download anything.

```sh
work=$(mktemp -d)
curl -fLsS https://raw.githubusercontent.com/Ajian-Motion/ajian-motion/f2fcfedcf6abe4a17a82ee0635134a606dac328e/Motions/BVH/move/firstwalk.bvh -o "$work/walk.bvh"
pnpm exec esbuild tools/experiments/walk-probe/probe.ts --bundle --platform=node --format=esm --packages=external --outfile=node_modules/.cache/walk.mjs
node node_modules/.cache/walk.mjs "$work/walk.bvh" > "$work/first.json"
node node_modules/.cache/walk.mjs "$work/walk.bvh" > "$work/repeat.json"
cmp "$work/first.json" "$work/repeat.json"
node -e 'for (const {model,name,metrics,comparison} of require(process.argv[1]).runs) console.log(model,name,metrics,comparison)' "$work/first.json"
pnpm exec vitest run tests/walkProbe.test.ts
```

[Ajian's license map](https://github.com/Ajian-Motion/ajian-motion/blob/f2fcfedcf6abe4a17a82ee0635134a606dac328e/NOTICE.md) covers project motion examples and standalone generated BVH under MIT. Retain the [notice](https://github.com/Ajian-Motion/ajian-motion/blob/f2fcfedcf6abe4a17a82ee0635134a606dac328e/LICENSE) if redistributing. No Ajian character or asset is needed beyond the motion. [Stride](https://patch.gg/jakey/stride) is also MIT. Inspected git.patch.gg/jakey/stride.git at 26beb5d3061a98e4934db0aeba6e97ba8f402299, including LICENSE, core.js and src/gaits.js. Its gaitClip reads actor clips, rate and travel state. Ajian allowed direct use of the existing Three BVHLoader without bringing a second character controller or fitting system into the experiment. Stride was not executed.

## Measurement

- The [format](https://github.com/Ajian-Motion/ajian-motion/blob/f2fcfedcf6abe4a17a82ee0635134a606dac328e/docs/FORMAT.md) uses centimetres in BVH, +Z forward and +X right. Sample the source skeleton at every key. Map eight world segment directions to the sheet Pose's forward/up/out convention, plus sagittal lean and horizontal root displacement. The target retains its own segment lengths, grounding and sheet yaw. No vertical root transfer, finger animation, ankle rotation transfer, joint twist reconstruction or new gameplay movement.
- Each run starts from a freshly parsed source-quality GLB. All paths use the game's Poser. Native uses walkFrame and poseFor at the 120 ms nativeApproach cadence, with linear root travel matched to the source's net forward distance. This isolates the cycle on a controlled path. It does not measure a specific battle route or its camera.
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

The broad near-mat ankle windows include toe-off. Their maximum displacements went from 247/251 to 247/259 mm for Kojiro and stayed at 325/377 mm for Tane. The following comparison uses a separate, fixed subset of samples for placement. It does not show an improvement over the entire near-mat interval.

## Per-foot correction

Call `capture` once without goals, then `plan` separately per foot. Supply the resulting key arrays to `capture` on a fresh bind scene with the same frames. The optional draw callback receives the frame index while that pose is active. See probe.ts for the full path. The report includes the goal arrays, source hashes and per-sample reach and surface residuals. These targets depend on the rig and path. Do not transfer them between performers.

1. Infer support only where the original sole is in the band and horizontal ankle speed is no faster than average forward travel. This is a straight-walk heuristic. Ease into and out of each interval over one native approach step (120 ms). A null key explicitly releases the plant. Only penetration is corrected on a free foot.
2. Use the interval midpoint's ball landmark as the target. Subtract the current ball-to-ankle offset to obtain an ankle goal. A pure ankle lock was rejected because Tane's forefoot moved up to 55 mm. Solve for the actual skinned sole minimum using the source joint plane, measured bone spans and the existing two-bone solver. Check reach before changing the rig. An impossible goal leaves that leg untouched and reports the miss.
3. Preserve the source hip-to-ankle radius as an extension bound except when blending a raised toe through heel strike. Restore the original boot orientation, then close remaining clearance using a bounded toe roll around the boot's lateral axis. Use the existing 35° toe convention and up to 12 bisections, remeasuring skin height on each pass. A residual above the solver epsilon (0.1 mm) fails. The pelvis, times and clip scale are never adjusted.

### Before and after on the same 301 samples

Maximum values across both sides. Penetration and step changes cover the full clip. Hover and horizontal displacement are measured over identical full-weight windows, from each window's first sample. These are anatomical landmarks, not tracked sole material points or proof of zero sliding.

| Model and path | Penetration mm | Hover mm | Ball drift mm | Ankle drift mm | Knee step ° |
| --- | --- | --- | --- | --- | --- |
| Kojiro raw | 18.37 | 11.67 | 19.18 | 27.02 | 6.49 |
| Kojiro corrected | ≤0.10 | ≤0.10 | 9.92 | 43.80 | 9.04 |
| Tane raw | 25.98 | 12.36 | 13.93 | 36.24 | 6.49 |
| Tane corrected | ≤0.10 | ≤0.10 | 11.42 | 49.17 | 8.16 |

Full-weight samples left/right were 82/106 for Kojiro and 78/104 for Tane. Zero failed solves. All 534 nonpenetrating released foot samples were identical. Peak horizontal ankle steps stayed at 59.15 mm and 56.45 mm respectively. All pelvis points were unchanged, including peak 3D steps of 25.96 and 25.73 mm. A separate local untextured CPU render used the posed meshes at every third sample with the camera tracking the pelvis. No generated media is required to run the probe.

Two independent runs of the corrected CLI produced byte-identical JSON with SHA-256 `c9cb712396d458f6ec326c1c165fff9fe97cfff9b219508b18e4d8f1a67ab87f`.
