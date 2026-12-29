# Agentastic move-strip audit: moves that look least like their names (December 29)

Branch: `dot/local-agentastic-1229-1311`. Read-only review: no source, move data, `dist/` or `assets/` changed.
`moves/body_slam.json` was not touched. Strips were rendered with `pnpm move:strip <id>` (default reference pair),
which starts and closes its own loopback server per render; no server was left running.

## What was done

- Listed `moves/`: 92 move files plus the schema. 25 have a `hit` result with poses and can be rendered; the other
  67 have `"results": []` and cannot produce a strip (`… has no "hit" result`).
- Rendered the `hit` strip for all 25 (`node_modules/.cache/<id>-hit.png`, 12 cells each) and inspected each strip
  plus zoomed impact cells.
- Scoped the final choice to the 17 moves integrated from the real-clip extraction
  (`docs/extraction-integrity-618.md`): anvil_press_slam, belly_to_belly, big_boot, blaze_chop, elbow_smash,
  european_uppercut, exploder_suplex, german_suplex, haymaker, iron_forearm, kneeling_side_slam, knife_edge_chop,
  quick_jabs, running_lariat, snap_suplex, titan_pile_slam, vertical_suplex.

## The three that look least like their names

1. **`quick_jabs` — "Quick Jabs"** (strike, 0.8 s). The clip has one arm extension: `jab_start` 0.17 s, `impact`
   0.20 s, `jab_end` 0.23 s, then 0.30–0.80 s standing in guard. One straight punch to the face, not a flurry of
   quick jabs; the defender only begins to step back at 0.30 s, after the arm is already retracted.

2. **`iron_forearm` — "Forearm Smash"** (strike, 1.6 s). At the 0.80 s `impact` the attacking arm is folded:
   the elbow sits at the defender's chest and the fist is back up near the attacker's own head. That reads as an
   elbow/short bent-arm punch, not a forearm swung across the chest, and the defender is still upright in guard on
   the impact frame (recoil starts at 0.90 s). More than half the clip (0–0.70 s) is the wind-up.

3. **`knife_edge_chop` — "Knife-Edge Chop"** (strike, 1.27 s). At the 0.50 s `impact` the attacker holds a flat open
   hand against the defender's upper chest with the arm straight and horizontal. The 0.40/0.47/0.50 keys go from
   guard straight to full extension with no wind-up or chopping arc, so it reads as a chest push; the defender's
   guard is still up at impact. Its impact pose is identical to `blaze_chop`'s (both hips forward +0.45 m / up 0.94 m,
   same hand target forward 0.26 m / up 1.42 m; same 12-pose structure, only the duration differs, 1.27 s vs 1.0 s),
   so the two chops are effectively the same clip and neither shows the knife-edge swing.

## Honourable mentions (not in the 17 extracted files)

- **`superkick`** (older authored clip): the 0.50 s `impact` lands the foot on the defender's chest with a bent knee
  and the defender upright; the defender only starts falling at 0.67 s. Reads as a mid front kick, not a high
  superkick to the head (the pose's left-foot target is the defender's head, but the render shows chest height).
- **`european_uppercut`** and **`elbow_smash`**: the defender is upright in guard on the impact frame in both; the
  arm change is subtle and both read as generic short arm strikes.
- **`belly_to_belly`** and **`exploder_suplex`**: nearly parallel arcs (attacker ends face down, defender goes
  vertical over the shoulder), so they are hard to tell apart by name.

## Not changed

No move JSON, editor code, assets, `dist/` or tests were edited. All 25 rendered moves remain `status: "draft"`.
The pictures use the reference pair (openPool), not the real roster; that visual check is still local.
