# Move-strip name audit (Dec 30, 02:37 CT)

Branch: `dot/local-agentastic-1230-0237` · Job board: #618 (claimed at
[comment 8215215291](https://github.com/JoshCLWren/suplex-saga/issues/618#issuecomment-8215215291))

No move data changed (`moves/body_slam.json` untouched). No `dist/` or `assets/` staged,
no server left running, no merge.

## Method

Re-rendered all 17 integrated real-clip extracted moves with:

- `pnpm move:strip <id> hit` (linked real roster packs, 12 frames per strip)
- `pnpm move:strip <id> --reference hit` (1.80 m reference rigs, all named keys)
- `pnpm move:clips moves/<id>.json` (capsule overlaps)
- a 1/60 s scan of the same reference rigs that reports the closest cross-wrestler
  capsule surface gap (negative = overlap) and joint positions at each named pose

Compared each strip with `docs/moves/<id>.md`. The three that still read least like
their names are below.

## 1. `big_boot` — the boot never reaches B's face

At the authored `impact` (0.500 s) and `sole_end` (0.567 s) the right boot is at
about forward -0.09 m / up 1.54 m, while B's head is forward 0.36 m / up 1.68 m.
The closest cross-wrestler surface gap at impact is **29.9 cm**
(`right_shin` ↔ `chest`). `pnpm move:clips` reports **0 overlaps** for the whole
hit; the closest gap anywhere is **12.6 cm** at 0.700 s (`right_foot` ↔
`left_thigh`), after B is already falling. It reads as a short high body/push
kick, not a boot to the face.

The reference sheet wants the sole on B's mouth/nose at sheet frame 31
(0.517 s) and full extension at 33 (0.550 s), with B's head giving backward only
after that. In the file B already recoils between `impact` and `sole_end`
(chest bend +18° → -2°, head nod +3° → -18°, hips forward 0.49 → 0.35 m) while
the boot is still well short.

Suggested authoring fixes:

- At `impact` and `sole_end`, move the attacker's `rightFoot` target forward
  about **+0.30 m** (from forward 0.03 / 0.01 to roughly 0.30–0.35) and up about
  **+0.12–0.15 m** (from up 1.46 / 1.50 to roughly 1.60–1.64) so the sole reaches
  B's chin/mouth at 1.68 m. Alternatively bring B's `hips` forward ~0.15–0.20 m
  and deepen his knees so his head is reachable, but extending the kick is the
  reference-faithful change.
- Re-check the `sole` contact rule (attacker `right_ankle` against defender
  `head`, offset forward 0.2661 / up -0.1585) after moving the foot; the current
  offset already expects the ankle around forward 0.09 / up 1.52 m, which the
  boot fails to reach.
- Keep B upright at `impact` and key the recoil only once the sole is in
  contact (hold the current `sole_end` recoil for the actual contact key).

## 2. `kneeling_side_slam` — A never kneels

At `impact` (1.233 s) A's hips are 0.50 m high and both feet are planted. His
knee joints are at 0.17 m (left) and 0.28 m (right); the lowest either knee gets
is **0.14 m** at 1.300 s. The reference sheet itself states "A stays standing
throughout", so this is a name/ID mismatch rather than an extraction error.
`pnpm move:clips` also reports 51 overlap intervals, including the attacker's
left hand/forearm 14/13 cm inside his own chest at 0.633–0.767 s and B's neck
8 cm inside A's hips at 0.667 s.

Suggested authoring fixes:

- The reviewed animation is a standing side slam. Rename the display name and ID
  (e.g. `side_slam` / "Side Slam") to match the sheet, or change the reference
  and key a real knee-down at impact (one knee near 0.08–0.10 m, hips around
  0.30–0.35 m, planted other foot). Renaming is the small change and matches the
  existing approved sheet.
- While re-posing, pull A's left hand/forearm out of his chest and keep B's neck
  clear of A's hips through the drop.

## 3. `titan_pile_slam` — B is thrown flat a body-length ahead instead of folded

At `impact` (1.433 s) A's hips are at forward 0.49 m / up 0.44 m, but B's hips
are at forward **1.32 m** / up 0.29 m (0.83 m ahead of A), B's head at forward
1.95 m / up 0.17 m and B's chest at forward 1.71 m / up 0.21 m. B's feet are up
at 1.03–1.05 m. The strip shows B laid out flat ahead of A, not folded at his
knees; the upper back is still ~6.5 cm above the mat at the authored impact
pose and only reaches it around `release`/`frame_45` (1.47–1.50 s).

The reference sheet (frame 86, 1.433 s) calls for A's knees touching the mat and
B's hips near 37 cm, upper back striking the mat at A's knees, folded about 105°,
with the legs passing beside A's torso. A's knees are on the mat (0.07–0.11 m),
but B's whole body is far too far forward and too straight.

Suggested authoring fixes:

- Pull B's `waist_l_end` (1.400 s) and `impact` (1.433 s) landmarks back about
  **0.6–0.7 m** (e.g. hips from forward 1.23/1.32 to roughly 0.55–0.65 m; chest
  from ~1.7 to ~1.0 m; head from ~1.95 to ~1.2 m) so B lands folded in front of
  A rather than thrown clear.
- Put B's hips near 0.37 m and his upper back at the mat at `impact` (instead of
  hovering at ~0.21 m), and key the 105° fold by bringing the B foot targets
  down/past A's torso instead of keeping them at 1.03–1.05 m.
- Re-run `pnpm move:clips` after the pose change to clear the remaining overlaps
  and confirm the `first_landing` mat contact lands on the impact pose.

## Runner-ups (secondary mismatches)

- `quick_jabs` — the strip reads as a single left jab and the reference summary
  itself says "one fast, straight left jab", but the plural name suggests more,
  and the closest cross-body gap at impact is 7.0 cm (`right_hand` ↔
  `left_hand`); a second jab or a rename would remove the mismatch.
- `haymaker` — the file swings the right arm almost straight while the sheet
  specifies the left rear-hand, bent-elbow roundhouse; the right hand stops
  8.5 cm from B's head.
- `elbow_smash` — ends 10.4 cm short of B's head and has 20 capsule overlaps,
  including the attacker's left forearm 19 cm inside his own chest at impact.
- `european_uppercut` — at impact the right hand is at 1.74 m but the closest
  contact at 0.633 s is `right_hand` ↔ `left_upper_arm` (-1.5 cm), not under
  B's chin.
- `iron_forearm` — closest contact is 6.2 cm (`right_upper_arm` ↔ `chest`) and
  10.4 cm at the authored impact (0.800 s).

## Verification

- All 17 moves rendered by `pnpm move:strip <id> hit` and `--reference hit`.
- `pnpm move:clips` run on all 17; `moves/big_boot.json`,
  `moves/kneeling_side_slam.json` and `moves/titan_pile_slam.json` pass the
  checker and were not modified.
- Real-roster strips are diagnostic only; not a full match or a size-pair test.
