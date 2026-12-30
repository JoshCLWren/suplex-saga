# Move-strip name audit — three least name-like extracted moves

Date: December 30, 2026, 03:46 CST. Issue claim: #618
(`claimed: agentastic (dot/local-agentastic-1230-0346)`). No move data was changed;
`moves/body_slam.json` is untouched. No `dist/` or `assets/` staged. The temporary
`move:strip` servers were closed by the command; no server is left running.

## Scope and method

Rendered all 17 integrated real-clip extracted moves with
`pnpm move:strip <id> --reference hit` (1.80 m reference rigs) and compared each
strip against `docs/moves/<id>.md`. Rendered the three flagged moves (and the
runner-up strikes) again with `pnpm move:strip <id> hit` on the linked real roster
packs. Measured every 1/60 s with the same reference skeletons: the surface gap
between every attacker/defender body capsule pair (segment-to-segment distance
minus both capsule radii; negative means overlap) and a `clippingWarnings` scan.
These capsule figures are diagnostics, not mesh or ring tests.

The three that read least like their names:

1. `big_boot`
2. `kneeling_side_slam`
3. `titan_pile_slam`

## 1. `big_boot` — boot misses the face and reads as a body push kick

Reference sheet (`docs/moves/big_boot.md`): frame 31 first contact, upper sole
meets B's face, heel roughly 1.50–1.60 m above the mat, ball at B's mouth/nose;
frame 54 B's upper back hits the mat.

Measured at the authored `impact` (0.500 s):

- A's right ankle is at forward **−0.054 m / up 1.407 m**, ball of foot at
  forward **−0.088 m / up 1.544 m**.
- B's head is at forward **0.358 m / up 1.682 m** (mouth/nose is slightly below
  the head joint). The boot is ~0.45 m short horizontally and ~0.14 m below the
  face.
- Closest cross-wrestler surface gap at impact is **29.9 cm**
  (`right_shin` ↔ `chest`). The closest gap anywhere in the hit is **12.6 cm**
  at 0.700 s (`right_foot` ↔ `left_thigh`) — after B has already begun to recoil.
- `pnpm move:clips moves/big_boot.json` reports **0 capsule overlap intervals**.
- Real-roster strip confirms the boot lands against B's arm/midsection while
  B's head is above it, so the move reads as a high push kick rather than a
  boot to the face.

Suggested authoring fix (all in `moves/big_boot.json`, hit result):

- In `impact` and `sole_end` attacker `rightFoot`, move the target forward
  ~0.20–0.30 m and up ~0.10–0.15 m (currently authored `forward` 0.03 / `up` 1.46
  at `impact`, and 0.01 / 1.50 at `sole_end`), **and/or** bring B's `impact`
  hips from forward 0.49 m to ~0.20–0.25 m at the same time.
- Re-check the `sole` contact against the face after the move: its target is
  already an ankle-to-head offset, but the posed foot never reaches it. Aim the
  sole at the mouth/nose (~1.65–1.70 m) and keep the heel in the sheet's
  1.50–1.60 m band.
- Delay B's recoil (`sole_end` and subsequent keys) until the boot contacts, so
  the head moves with the boot rather than before it.

## 2. `kneeling_side_slam` — A never kneels (reference also says he stays standing)

Reference sheet (`docs/moves/kneeling_side_slam.md`) says “A stays standing
throughout” and “A drives down with both feet under him.” The move is named
Kneeling Side Slam, but the authored and sheeted action is a standing side slam.

Measured at the authored `impact` (1.233 s):

- A's hips are **0.500 m** above the mat with both feet planted (`up 0`).
- A's knee joints are **0.173 m** (left) and **0.277 m** (right) above the mat;
  the lowest either knee gets in the whole hit is **0.142 m** at 1.300 s.
  Neither knee touches or nears the mat.
- B is already flat on the mat at impact (hips 0.174 m, pitch 270°), so the
  landing itself reads as a side slam; only the name promises kneeling.
- `pnpm move:clips moves/kneeling_side_slam.json` reports **51 capsule overlap
  intervals**, including A's left hand 8 cm inside his own belly around
  0.722–0.767 s during the draped carry. That is a separate soft-tissue clipping
  issue in the lift, not the name mismatch.

Suggested authoring fix:

- Recommended: rename the move (display name and, if practical, ID) to **Side
  Slam**, which matches the reviewed sheet and the current action. No pose
  rewrite is needed for the name to be truthful.
- If “Kneeling” is wanted instead: key both knees down at `impact` (knee joints
  ~0.08–0.10 m above the mat, hips ~0.30–0.35 m, weight on the knees) and
  revise the reference sheet accordingly, since the sheet currently contradicts
  the name. Also tighten the carried arm/hand targets to remove the self-overlap
  at 0.722–0.767 s.

## 3. `titan_pile_slam` — B lands stretched flat ahead instead of folded at A's knees

Reference sheet (`docs/moves/titan_pile_slam.md`): frame 86 (1.433 s) is impact
with A's knees down (hips ~41 cm), B's torso 250°, B folded ~105° with hips
~37 cm and upper back striking at A's knees; frame 90 has the pelvis landing
with thighs close to the chest; the waist lock remains ~0.6 weight through
frames 85–88.

Measured at the authored `impact` (1.433 s):

- A is correctly on both knees (knee joints **0.069 / 0.109 m**, hips **0.440 m**).
- B's hips are at forward **1.319 m** vs A's **0.490 m**: B's pelvis is
  **0.83 m ahead of A's pelvis**. B's chest is at forward 1.712 m and head at
  1.953 m, while A's knees are at forward ~0.19–0.38 m — B's upper back is
  **~1.3–1.6 m ahead of A's knees**, not striking there.
- B is stretched horizontally (pitch 260°, `chest.bend` 0) with hips at 0.292 m
  and both feet still **1.03–1.05 m above the mat**, rather than folded with
  thighs toward the chest. The closest cross-wrestler surface gap at impact is
  **32.6 cm** (`right_hand` ↔ `left_thigh`), and the waist grip ends at
  `waist_l_end` 1.400 s, 33 ms before impact.
- `pnpm move:clips moves/titan_pile_slam.json` reports **24 overlap intervals**,
  including A's left forearm 9 cm inside his own chest during the inverted hold
  (0.700–1.267 s). Real-roster strip shows B lying out to the side/front of A
  rather than curled against A's knees.

Suggested authoring fix:

- In B's `waist_l_end` and `impact` poses, pull the hips and torso landmarks back
  toward A by ~0.55–0.70 m (from forward 1.23/1.32 m to roughly 0.60–0.70 m),
  place B's hips near the sheet's 0.37 m at impact, and move B's chest/upper
  back to strike at A's knees.
- Fold B's legs: bring the thigh/knee and foot targets toward B's chest so the
  hip fold reaches ~105° at impact (feet no longer 1.03–1.05 m up), then let
  the pelvis settle by the next key.
- Keep A's hands on B's belly through `impact` (extend `waist_l_end` to
  `impact` or `release` rather than stopping 33 ms early), and clean up the
  forearm/chest self-overlap in the inverted hold.

## Runner-ups (not among the three, but worth a pass)

- `quick_jabs` — only **one** jab despite the plural name; the reference sheet
  itself describes one fast left jab. Impact surface gap is 7.0 cm
  (`right_hand` ↔ `left_hand`), and the last 0.40 s of the 0.80 s clip is idle.
  Either rename to Quick Jab or author a second jab in 0.40–0.80 s.
- `haymaker` — 8.5 cm surface gap at impact (`right_hand` ↔ `head`) and 13
  self-overlap intervals; wind-up reads well in the strip, but the arm is
  nearly straight at impact instead of the sheet's bent-elbow roundhouse.
  Bend the elbow at impact and close the 8.5 cm gap.
- `elbow_smash` — 10.4 cm impact gap (`right_upper_arm` ↔ `head`), minimum
  8.9 cm, 20 overlap intervals; reads as a short check rather than an elbow.
- `european_uppercut` — 9.2 cm impact gap; at 0.633 s the hand overlaps B's
  upper arm (−1.5 cm) before rising, so it clips the guard/chest path.
- `iron_forearm` — 10.4 cm impact gap and 6 self-overlap intervals; reads as a
  short forearm to the chest rather than a forearm across the jaw.

## Full 17-move reference-rig scan

Impact surface gap uses the authored impact time; minimum gap is over the whole
hit; `—` means the closest pair at that instant. Negative gaps are overlaps.

| Move | Impact s | Impact gap | Closest over hit | Overlap intervals |
| --- | ---: | ---: | --- | ---: |
| anvil_press_slam | 1.800 | 57.1 cm | −12.1 cm @0.583 | 2 |
| belly_to_belly | 1.233 | 83.8 cm | −18.5 cm @0.283 | 1 |
| big_boot | 0.500 | **29.9 cm** | 12.6 cm @0.700 | 0 |
| blaze_chop | 0.367 | −2.3 cm | −2.3 cm @0.367 | 2 |
| elbow_smash | 0.367 | 10.4 cm | 8.9 cm @0.400 | 0 |
| european_uppercut | 0.700 | 9.2 cm | −1.5 cm @0.633 | 1 |
| exploder_suplex | 0.933 | 45.7 cm | −7.9 cm @0.567 | 3 |
| german_suplex | 1.133 | −1.4 cm | −15.6 cm @1.567 | 3 |
| haymaker | 0.633 | 8.5 cm | 7.1 cm @0.650 | 0 |
| iron_forearm | 0.800 | 10.4 cm | 6.2 cm @0.900 | 0 |
| kneeling_side_slam | 1.233 | 11.3 cm | −16.9 cm @0.350 | 2 |
| knife_edge_chop | 0.500 | −2.3 cm | −2.3 cm @0.500 | 1 |
| quick_jabs | 0.200 | 7.0 cm | 6.3 cm @0.233 | 0 |
| running_lariat | 0.533 | 3.0 cm | 0.9 cm @0.617 | 0 |
| snap_suplex | 1.000 | 20.0 cm | −18.6 cm @0.583 | 1 |
| titan_pile_slam | 1.433 | **32.6 cm** | −4.9 cm @0.283 | 5 |
| vertical_suplex | 3.900 | 19.5 cm | −18.1 cm @0.900 | 1 |

Cross-capsule intervals above differ from `pnpm move:clips` totals because the
table counts only attacker–defender overlaps, while `move:clips` also counts
each wrestler's own capsule self-overlaps.

## Verification

- `pnpm move:check moves/big_boot.json moves/kneeling_side_slam.json
  moves/titan_pile_slam.json` → all ok.
- All 17 reference strips rendered; real-roster strips rendered for the three
  flagged moves and five runner-up strikes on the linked packs.
- No move JSON edited; `git diff -- moves/` is empty. No `dist/` or `assets/`
  staged. Temporary `move:strip` HTTP servers close before the command returns;
  no server is running.
