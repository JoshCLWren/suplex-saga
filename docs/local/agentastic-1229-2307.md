# Agentastic audit: extracted moves that look least like their names (December 29, 11:12 PM CST)

Branch: `dot/local-agentastic-1229-2307`. Claimed on issue #618. No move data changed, `moves/body_slam.json`
untouched, no `dist/` or `assets/` staged, no server left running.

## Method

- Rendered all 17 real-clip extracted moves (the integrated set in `docs/extraction-integrity-618.md`) with
  `pnpm move:strip <id> hit` on the linked real roster packs (`assets/3d/packs`, Chrome, default pair Alembir
  Calx vs Arjun Deshmukh) and with `pnpm move:strip <id> --reference hit` on the 1.80 m reference rigs.
- Compared each strip with its `docs/moves/<id>.md` reference sheet, ran `pnpm move:clips moves/<id>.json`, and
  measured joint positions and the closest cross-wrestler capsule gap at 1/60 s samples on the 1.80 m reference
  rigs. Capsule and joint numbers below are from those reference rigs, not the roster meshes.
- Pictures are in `node_modules/.cache/` (`<id>-hit.png` and `<id>-hit-reference-medium-medium.svg`).

Earlier audits on #618 flagged similar candidates from reference strips. This pass re-checks the current files
with the real roster models and fresh cross-body gap numbers. The three that still read least like their names:

## 1. `big_boot` (Big Boot) — the boot never reaches B's face

At `impact` (0.500 s, sheet frame 33), A's right ankle is at forward -0.05 m / up 1.41 m and the ball of the boot
at forward -0.09 m / up 1.54 m. B's head centre is at forward 0.36 m / up 1.68 m. The closest cross-wrestler gap
at that key is **29.9 cm** (`right_shin` to `chest`); over the whole hit the closest is **12.6 cm** at 0.700 s
(`right_foot` to `left_thigh`), and `pnpm move:clips` reports **0 cross-wrestler overlap intervals**. The boot is
therefore at waist/hip height and roughly 0.45 m short of B's head, while B's chest and head are already recoiling
(the strip shows the leg stopping below B's guard). At `sole_end` (0.567 s) the foot is at forward -0.08 m /
up 1.44 m (ball up 1.57 m), so the gap does not close.

The sheet (`docs/moves/big_boot.md`, frames 31–34) requires A's broad sole across B's mouth and nose with A's heel
at 1.50–1.60 m and four frames of yielding surface contact. It also says to adjust B's approach distance and knee
bend to meet the boot.

Suggested authoring fix:

- Raise the right-foot target by roughly +0.10–0.15 m and push it forward about +0.25–0.30 m at `impact` and
  `sole_end` (toward forward ~0.25–0.30, up ~1.56–1.60 for the ankle), or advance B's approach roughly 0.25–0.30 m
  and deepen his knee bend, keeping A's supporting left foot planted.
- Re-target the `sole` contact (currently `right_ankle` → `head`, offset forward 0.2661 / up -0.1585) to the
  mouth/nose and span `impact`→`sole_end` so contact holds while B's head yields.
- Delay B's torso/head recoil until the boot's first contact frame so he does not start falling before being hit.

## 2. `kneeling_side_slam` (Kneeling Side Slam) — A never kneels

At `impact` (1.233 s) A's hips are at 0.47 m with both feet still planted (right ball 0.03 m above the mat). A's
left knee is **0.17 m** high and right knee **0.28 m**; across the whole hit the lowest knee joint is 0.07 m in a
transient crouch, not a kneel. The real-roster strip shows a deep squat, an upside-down lift and a standing drop,
with A never putting a knee on the mat.

The reference sheet `docs/moves/kneeling_side_slam.md` itself says **"A stays standing throughout"**, and its
key-pose table only calls for A to bend his knees and absorb on his feet. The extracted poses match that sheet, so
the name and ID are what disagree with the motion. `pnpm move:clips` also reports 51 capsule overlap intervals
here, including A's left hand 14 cm inside his own chest at 0.667 s.

Suggested authoring fix (needs an owner naming decision):

- Recommended, cheaper and matches the reviewed sheet: rename the move/ID to a side slam (for example `side_slam`)
  and drop "Kneeling" from the display name; no pose change is needed for the name to be accurate.
- If the name is intended: key a genuine knee-down at the drop (A's hips ~0.30 m, both knee joints ~0.08–0.10 m at
  `impact`, hold through about 1.30 s, then stand) and lower B's landing to match. Clean up the hand/chest self
  overlaps at the same time.

## 3. `titan_pile_slam` (Sit-Out Tombstone Slam) — B is thrown flat ahead instead of dropped folded at A's knees

At `frame_39` (1.300 s) B's pelvis is at forward 0.56 m / up 1.21 m with his feet up at about 2.04 m. By `impact`
(1.433 s) B's pelvis has moved to forward 1.25 m / up 0.29 m, his head to forward 1.95 m / up 0.17 m, and his feet
are still at about 1.03–1.05 m — B's hips travel roughly 0.69 m forward and 0.92 m down in 0.13 s. A's hips are at
forward 0.52 m / up 0.41 m, so B's pelvis lands about **0.73 m ahead of A's pelvis** with B flat (`chest.bend` 0°)
and his legs sticking up. The strip shows A on his knees with B lying a body-length ahead rather than folded over
A's knees.

The sheet (`docs/moves/titan_pile_slam.md`, frames 85–90) calls for B's shoulder blades to strike at A's knees
with B's hips at 37 cm and a ~105° hip fold, his legs passing beside A's torso as he unrolls. A's own knee drop is
close (left knee 0.07 m, right 0.11 m at impact).

Suggested authoring fix:

- Pull the `waist_l_end` and `impact` B landmarks back roughly 0.6–0.7 m so B's pelvis stays near forward
  0.55–0.65 m and his shoulders land at A's knees; keep A's existing knee drop.
- Set B's pelvis near 0.37 m at `impact`, key the ~105° hip fold (B's chest/hip bend) through impact, and keep his
  legs folded over his chest until after the shoulder contact rather than lifted at 1.03–1.05 m.
- Keep the waist lock closed a little longer so B does not separate from A before the downward drive.

## Runner-ups (measured, not selected)

- `elbow_smash` — the elbow stops **8.9–10.4 cm** short of B's head (`right_upper_arm` ↔ `head`) and
  `move:clips` reports 20 self-overlap intervals, including A's left hand 16 cm inside his own chest at impact.
- `haymaker` — the extracted punch uses the **right** arm as a nearly straight arm (about 15° elbow flexion) with
  the wind-up above the head at 0.400 s, while the sheet asks for a camera-side left rear-hand roundhouse with a
  bent elbow (44° at contact); contact is 7.1–8.5 cm short. It still reads as a punch, but not as the specified
  haymaker.
- `quick_jabs` — one authored jab despite the plural name (the sheet itself says "one fast, straight left jab").
- `running_lariat` — closest approach 0.9 cm at 0.617 s and 3.0 cm at impact; the run-in and clothesline read
  correctly.
- `european_uppercut` — contact at 0.633 s is on B's upper arm and the 0.700 s impact key is 9.2 cm short; the
  pose still reads as an uppercut.

## Verification

- `pnpm move:strip <id> hit` (real roster) and `pnpm move:strip <id> --reference hit` completed for all 17
  integrated extracted moves; strips are under `node_modules/.cache/`.
- `pnpm move:clips` and the 1/60 s cross-capsule scan ran for the three selected moves and the runner-ups.
- `pnpm move:check moves/big_boot.json moves/kneeling_side_slam.json moves/titan_pile_slam.json` passes (no move
  data changed).
- Real-roster strips are diagnostic pictures, not a full match or size-pair check; joint/gap numbers are from the
  1.80 m reference rigs.
