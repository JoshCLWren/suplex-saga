# Real-clip extraction results (#618)

Run on the owner machine with the real `assets/3d/match/wrestler.glb` on `dot/local-extract-agentastic`.
`moves/body_slam.json` was not touched.

## Method

For each move whose `_A`/`_B` animations exist in `wrestler.glb`:

1. `pnpm move:from-clip <id>` (rewrites hit poses, impact and contacts)
2. `pnpm move:check moves/<id>.json`
3. `pnpm move:from-clip <id> --compare` and inspect the side-by-side frames at start, intermediate poses, impact and end

Only moves passing the checker were kept. Non-hit outcomes, rules and named pose keys were unchanged by
the extractor (verified by comparing everything except `hit` poses/impact/contacts against `HEAD`).

## Extracted and kept (19)

All 19 passed `pnpm move:check`, with the animation length, pose count and hold count matching
`docs/clip-setup-inventory-618.md`. Each side-by-side comparison matched the source clip on impact,
grips/contacts, body trajectory and ending.

| ID | Poses | End s | Contacts | Compare notes |
|---|---:|---:|---:|---|
| anvil_press_slam | 29 | 2.3333 | 3 | press, lift, slam, stand-over end match |
| belly_to_belly | 30 | 2.1333 | 2 | belly-to-belly lift and ending match |
| big_boot | 17 | 1.4667 | 0 | kick contact and defender fall match |
| blaze_chop | 12 | 1.0000 | 0 | chop contact and recoil match |
| camel_clutch | 54 | 4.4000 | 4 | seated hold, chin clasp and release match |
| elbow_smash | 12 | 1.0000 | 0 | elbow contact and head snap match |
| european_uppercut | 17 | 1.4667 | 0 | uppercut contact and head snap match |
| exploder_suplex | 25 | 1.9333 | 3 | wrap, lift, release and landing match |
| german_suplex | 44 | 2.6000 | 4 | bridge hold (`bridge`, `bridge_last`) preserved; landing matches |
| haymaker | 18 | 1.4667 | 0 | wind-up and contact match |
| iron_forearm | 18 | 1.6000 | 0 | forearm contact and recoil match |
| kneeling_side_slam | 29 | 2.0000 | 3 | scoop, lift, slam and standing end match |
| knife_edge_chop | 16 | 1.2667 | 0 | chop contact and recoil match |
| quick_jabs | 11 | 0.8000 | 0 | double jab matches |
| running_lariat | 22 | 1.6000 | 0 | run-in, clothesline and fall match |
| snap_suplex | 20 | 1.5000 | 3 | facelock, snap and landing match |
| titan_pile_slam | 34 | 2.5000 | 6 | shoulder/waist grips, lift, pile-driver landing and end match |
| top_rope_splash | 38 | 3.2667 | 6 | corner setup, rope/pad contacts and splash landing match; attacker ends standing |
| vertical_suplex | 54 | 4.8000 | 3 | facelock, waist grip, lift, drop and both-down ending match |

## Not extracted

No `_A`/`_B` animation pair exists in `assets/3d/match/wrestler.glb` for these setups, so they were not
attempted; the move files are unchanged:

- `leg_drop`
- `running_big_boot`
- `sidewalk_slam` (extraction fails with `Error: no animation called sidewalk_slam_A`)
- `stomp`
- `superkick`

`body_slam` exists in the binary but was left untouched as instructed.

## Known gaps

- `running_big_boot` and `superkick` remain source-confirmed only (see `docs/clip-setup-inventory-618.md`).
- No browser playtest was run; this report covers extraction, the checker and the side-by-side clip comparison only.
