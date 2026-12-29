# Move-strip name-match picks (agentastic-1229-1051)

## What I did

- Listed the 25 extracted moves that have a clip in `tools/moves/clips/` and rendered every
  one of them with `pnpm move:strip`, which writes `node_modules/.cache/<move>-hit.png`
  (4 columns x 360px, 320px rows, each cell labelled with its pose time and name).
- Inspected all 25 strips, zooming the 360px cells where the pose was hard to read, and
  compared what was drawn against the move's name and against the clip's own named
  moments in `tools/moves/clips/<move>.json`.
- No source file was changed. `moves/body_slam.json` was not touched; `dist/` and
  `assets/` were not staged or committed. `pnpm move:strip` renders headlessly and left no
  server running.

## The three weakest name matches

### 1. `camel_clutch` - no chin clasp, no clutch, no arch

The strip shows the attacker standing next to a face-down defender, lowering into a
kneeling sit on the defender's back, sitting there holding both shoulders, then standing
back up. The extracted result has only 5 poses: `ready` (0.00s), `lower` (0.30s),
`tableau` (0.60s), `hold` (1.48s), `release` (1.94s).

- `tableau` and `hold` put the attacker's hands on the defender's `left_shoulder` and
  `right_shoulder` (open hands, no grip), and the only contact in the file is `seat`
  ("attacker hips on defender lower_back"). Nothing clasps the chin and nothing pulls
  the head back.
- The defender is `pitch: 90` (flat on the mat) in every pose, with hips at `up: 0.16`
  at most, so he never arches or is lifted into a camel clutch.
- The source clip has 54 moments with `chin_clasp` (1.00s), `hold` (1.60s),
  `last_hold` (3.27s) and `arm_over_thigh_l_end` (3.37s). All of those beats were dropped
  during extraction, and the 1.94s result is less than half the 4.4s clip.
- It reads as "sits on a downed man's back", not a camel clutch.

### 2. `quick_jabs` - one jab and then half a second of standing still

`jab_start` is 0.17s, `impact` 0.20s and `jab_end` 0.23s. That is the only strike in the
0.80s clip: a single short right hand (`jab` contact, attacker `right_wrist` against
defender `head`).

- The remaining 0.57s of the clip (frames 9-21, 0.30s-0.70s, then `finish` at 0.80s) is
  both men standing in the same ready pose with no second jab.
- The name promises repeated jabs ("jabs", plural); the animation delivers one and then
  idles for longer than the strike itself took.

### 3. `vertical_suplex` - a 2.6 second static hold that ends face-down, no bridge

- From `b_air` (0.80s) to `a_falls` (3.40s) the defender is held upside down in front of
  the attacker with no change worth drawing: frames 36 through 99 (1.20s-3.30s) are
  effectively identical, defender `pitch` 177-179 and hips `up` 2.0. That is over two
  seconds of the 4.8s move spent frozen.
- The finish is a drop, not a suplex throw. The attacker tips forward (`pitch` -70 ->
  -90) rather than bridging back, and at `impact` (3.90s) the defender's `pitch` is 255,
  i.e. he lands face-down (prone) next to the attacker. The strip shows exactly that:
  `3.90s impact`, both men flat and the defender on his stomach.
- There is no bridge, no snap-back and no back-first landing, so the result looks like a
  vertical drop/hold rather than a vertical suplex.

## Runners-up (looked close enough, not picked)

- `top_rope_splash`: extraction kept only 7 of the clip's 38 moments (missing `takeoff`,
  `impact`, `splash_end`), and in the strip the attacker starts floating upright rather
  than on a rope (there is no rope geometry in the strip), but the dive, spread and
  landing still read as a top-rope splash.
- `stomp`: the clip has two stomps (`stomp_one_end` 0.67s, `stomp_two_start` 0.87s) and
  the extracted result keeps both (knee lift at 0.80s, second stamp at 1.20s).
- `anvil_press_slam`: the press-and-drop reads, but the defender briefly snaps upright
  between `release` (1.53s) and `impact` (1.80s), which is a pose-interpolation wart
  rather than a wrong move.
- `elbow_smash`, `european_uppercut`, `haymaker`, `blaze_chop`, `knife_edge_chop`,
  `iron_forearm`, `big_boot`, `running_big_boot`, `running_lariat`, `superkick`,
  `leg_drop`, `german_suplex`, `snap_suplex`, `exploder_suplex`, `belly_to_belly`,
  `kneeling_side_slam`, `sidewalk_slam`, `titan_pile_slam` all showed the named move.
