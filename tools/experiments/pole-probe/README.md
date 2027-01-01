# Fixed-target pole experiment (#1008, #858)

Run from the repo root with source GLBs present.

```sh
pnpm exec esbuild tools/experiments/pole-probe/probe.ts --bundle --platform=node --format=esm --packages=external --outfile=node_modules/.cache/pole.mjs
node node_modules/.cache/pole.mjs > /tmp/poles.json
pnpm exec vitest run tests/poleProbe.test.ts
```

The JSON includes source hashes, cast role, side, peak intervals in seconds, metres, degrees and hinge/reach witnesses. A failed load or unavailable solve exits 2 with unknown on stderr. These are constructed stress cases using the starting Iron Forearm attacker as a template. They do not establish that a shipped clip flips.

## Mechanism and scope

For explicit keys, fromFile/limbs mixes pole components in the body frame. The editor's manBetween does likewise. vec.bend projects away the part along the root-to-target line and uses a fallback below 1e-6. A pole of length one parallel to that line can trigger exactly the same fallback as zero.

For a stationary chord in a fixed pelvis or chest frame, polePath finds the closest point to zero on the projected segment, even between ticks. Degenerate endpoints return unknown. When that segment enters the fallback zone, ask the author to insert a key or specify winding about root → target. The optional arc rotates the projected unit direction at steady angular speed in eased share. Only projected direction matters here. The fixtures choose opposite windings for opposite sides. Outside the zone the original component mix remains intact, even if it turns quickly.

Playback uses poseMen with the original pair, then the same solver with only the sampled pole substituted. The midpoint also goes through editor insertion and playback. Each trial lasts one second at 30 Hz. Branch change measures azimuth of the actual pivot around the chord. Near extension this angle can be noisy, so also inspect pivot travel. The near-straight case leaves twice the solver reach epsilon below full extension.

## Observations

Kojiro, Tane and Lazaro each take attacker left and defender right with a second source rig. Across those six placements the opposing and nearly parallel midpoint cases produced these peak adjacent changes.

| Pivot | Linear travel | Arc travel | Linear azimuth | Arc azimuth |
| ----- | ------------- | ---------- | -------------- | ----------- |
| Knee  | 394–414 mm    | 29–31 mm   | 90–91°         | 6°          |
| Elbow | 401–471 mm    | 22–26 mm   | 131–160°       | 6°          |

Near extension the opposing cases dropped from 12–16 mm to under 1 mm. Ordinary controls had identical pivots. No reach warnings occurred. Solved endpoints differed by less than 0.001 mm across paths.

Ground checks cover three samples straddling cancellation on the left opposing trials. The stationary root budget allows reach epsilon per second. The pivot travel budget is half a circle at upper segment radius per second. The arc cleared step warnings and boot gaps stayed within 1 mm. Targeting a hand centre at floor level still buried skin by about 59–75 mm on the arc. Keep those penetration failures visible.

Use this as a warning and offline preview only. Winding cannot repair reversed endpoints. Hinge failures remain, and the arc can pass through the body. A stationary solved endpoint does not lock a rotating contact patch. Moving chords, changing body frames, implicit poles, collisions and full-clip suitability need separate review.
