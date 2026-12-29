# Move-name visual audit (2026-12-29 12:17 CST)

I rendered every extracted move that has a playable `hit` result (25 of 92 moves) with
`pnpm move:strip <id> hit`, then compared the rows against the move names. The other 67 files
have empty `results` and cannot be rendered yet. The strips were written only to
`node_modules/.cache`.

## Three least name-like

1. **`camel_clutch`** — At 0.60s and 1.48s the attacker is squatting over the face-down defender
   with both hands on the defender's shoulders. He never reaches under the chin or pulls the head
   back. It reads as a back straddle/pin, not a camel clutch. The file confirms both hand targets
   are `left_shoulder` and `right_shoulder` for the whole hold.
2. **`quick_jabs`** — The 0.80s hit shows one arm extension and one impact at 0.20s, followed by
   a long return to guard. It reads as a single quick jab, not repeated jabs.
3. **`kneeling_side_slam`** — The defender is released at 1.13s and hits at 1.23s while the
   attacker is upright with both legs down. The strip shows a standing/crouching side slam, not a
   kneeling one; no knee-down posture is readable at the impact.

## Close calls left out

- **`european_uppercut`** looks like a shove in the full contact sheet, but the close crop shows
  the right hand drop and then drive upward under the chin, with a clear head reaction. It reads
  as an uppercut after all.
- **`knife_edge_chop`** and **`blaze_chop`** share nearly the same flat arm strike; neither makes
  the edge of the hand especially clear, but both still read as chops.
- **`iron_forearm`** reads a little like a short clothesline, but the bent arm and chest contact
  are close enough to the name.

No move source, `moves/body_slam.json`, `dist/`, or `assets/` was changed. The temporary strip
server created by `pnpm move:strip` was closed by the script at the end of each render.
