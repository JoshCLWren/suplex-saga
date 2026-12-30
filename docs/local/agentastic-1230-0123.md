# Agentastic audit: extracted moves that look least like their names (December 30, 01:29 CST)

Branch: `dot/local-agentastic-1230-0123`, claimed on issue #618. No move data, `dist/`, or `assets/` changed;
`moves/body_slam.json` untouched; no server left running.

## Method

- Rendered the 17 integrated real-clip extracted moves (`docs/extraction-results.md`) with `pnpm move:strip <id> hit`
  on the linked real roster packs (`assets/3d/packs`, Chrome, default pair) and with
  `pnpm move:strip <id> --reference hit` on the 1.80 m reference rigs (`medium`/`medium`).
- Spot-checked the strips against each `docs/moves/<id>.md` reference sheet.
- Measured joint positions on the 1.80 m reference rigs at 1/60 s with a temporary script outside the repo
  (not committed), plus `pnpm move:clips moves/<id>.json` for overlap counts and cross-wrestler capsule gaps.
  Capsule numbers are reference-rig estimates, not real mesh intersections.

The three that read least like their names:

## 1. `quick_jabs` (Quick Jabs) — one jab, and it stops at the guard

The strip shows a single straight arm shot that reaches out at 0.17–0.20 s and is already back in guard by 0.40 s;
the last 0.40 s of the 0.80 s clip is an idle guard hold. Only one hand (`right_hand`) ever extends; the other stays at
the chin throughout.

At `impact` (0.200 s) A's right hand is at forward 0.19 m / up 1.65 m while B's head is at forward 0.43 m / up
1.71 m: the fist centre is about 0.25 m short, **~13 cm of capsule surface gap to B's face**, and the closest
cross-wrestler pair at impact is actually `right_hand`–`left_hand` at **7.0 cm** — the jab lands at B's guard, not
his jaw. B's head drifts back only slowly after contact (0.43 m at 0.20 s → 0.52 m at 0.30 s → 0.57 m at 0.40 s),
so there is no visible snap; the strip reads as a soft single push-jab.

The reference sheet (`docs/moves/quick_jabs.md`) itself describes "one fast, straight left jab" with a sharp
backward head jerk at frame 12 and a short stumble, so the sheet and the clip agree on one jab and the plural name
is what disagrees with both. The reaction timing is the second mismatch: the sheet wants the head to jerk first,
before A's body recovers.

Suggested authoring fixes:

- Decide the name/action match: either rename the display name (and, if/when safe, the ID) to **Quick Jab** to fit
  the sheet and the one-jab clip, or author a second jab into the dead 0.40–0.80 s span (e.g. another
  `jab_start` at ~0.42 s, `impact` ~0.48 s, `jab_end` ~0.52 s, guard recovery to 0.80 s) so the plural is earned.
- Extend the jab to the face: push the `right_hand` target at `impact`/`jab_end` about 0.10–0.13 m further toward B
  (or advance B's stance by the same amount), so the knuckles meet B's lower cheek/jaw as the sheet asks, instead of
  terminating at B's guard.
- Sharpen the hit: move B's head ~0.10–0.15 m backward between 0.20 s and 0.233 s (and add a shoulder twist toward
  the hit direction) so the recoil reads as a snap; keep the backward foot step that already happens at 0.5 s
  (B's left foot moves 0.31→0.58 m), which matches the sheet's frame 23–31 step.

## 2. `kneeling_side_slam` (Kneeling Side Slam) — A never kneels

Across the whole 2.00 s hit A's lowest knee joint is **0.142 m** (at 1.30 s); at `impact` (1.233 s) his knees are
at 0.17 m (left) and 0.28 m (right) with his pelvis at 0.50 m and both feet planted at 0.07–0.08 m. Before the
lift (0.33 s) he only reaches a deep squat (pelvis 0.54 m, knees 0.22/0.29 m), rises upright to lift (pelvis
0.99 m at 0.90 s), then squats again and straightens to finish (pelvis 0.97 m at 2.00 s). The strip has A on both
feet the entire time, standing over a flat B after the drop.

The motion matches the reference sheet (`docs/moves/kneeling_side_slam.md`), which says **"A stays standing
throughout"** and only asks A to bend his knees and absorb on his feet. The name and ID are therefore what
contradict the reviewed motion. `pnpm move:clips` also reports **51 capsule overlap intervals** on the 1.80 m
reference rigs (e.g. A's head 17 cm inside B's chest at 0.35 s, A's left hand 8 cm inside his own belly at
0.77 s), so the current poses also need cleanup before the move is polished.

Suggested authoring fixes:

- Recommended (cheapest, matches the sheet): rename the display name to **Side Slam** and drop "Kneeling" — the
  existing poses then match the name. Changing the ID also needs any rules/reference links checked.
- If the name is intended, author a real knee-down at the drop: around `impact` (1.233 s) put one knee joint at
  ~0.08–0.10 m (pelvis ~0.30 m), keep both feet planted, hold the kneel through ~1.30–1.40 s, then push A up by
  the 1.50–2.00 s recovery; lower B's landing to match the reduced drop height.
- While there, clean the self/cross overlaps flagged by `move:clips` around 0.23–0.70 s and 0.77 s, and keep the
  squat before the lift so the lift still reads.

## 3. `big_boot` (Big Boot) — the boot reaches B's chest, not his face

At `impact` (0.500 s) A's right boot capsule runs from 1.41 m to 1.54 m high (heel-to-ball), while B's head is at
1.70 m and B's chest is at 1.35 m: the sole is at sternum/shoulder height, **16–29 cm below B's head**, and the
closest cross-wrestler surface at impact is **0.299 m** (`right_shin`–`chest`). At `sole_end` (0.567 s) the boot
rises only to 1.44–1.57 m while B's head has already started to tilt back. The closest gap over the whole move is
0.126 m at 0.700 s (`right_foot`–`left_thigh`), and `move:clips` reports 0 cross-wrestler overlaps.

The strip therefore reads as a high body kick / push kick: the boot meets B's chest and shoulder as he is already
falling away. The sheet (`docs/moves/big_boot.md`, frames 31–35) requires the upper half of the sole across B's
mouth/nose, heel at 1.50–1.60 m, with B's approach distance and knee bend adjusted to meet the boot.

Suggested authoring fixes:

- Adjust B's approach rather than only A's leg: move the `impact` and `sole_end` defender positions ~0.25–0.30 m
  closer to A (and/or deepen B's knees) so the boot surface reaches B's mouth/nose instead of stopping ~0.30 m
  short at chest height.
- Raise A's `rightFoot` targets about +0.10–0.15 m and push them forward about +0.20–0.25 m at `impact`
  (currently `forward: 0.03, up: 1.46`) and `sole_end` (currently `forward: 0.01, up: 1.50`), keeping the left
  support foot planted and the pelvis steady, so the sole sits at ~1.60–1.70 m at B's face.
- Re-target the `sole` contact (currently `right_ankle` → defender `head`, offset forward 0.2661 / up -0.1585)
  to B's mouth/nose and hold it across `impact`→`sole_end` so the head yielding happens after first contact.
- Delay B's torso/head recoil until the boot's first contact so he does not start falling before being hit.

## Runner-ups (not selected)

- `haymaker` — the strip reads as a straight-arm open-hand slap rather than the sheet's wide bent-elbow roundhouse:
  the right-hand-to-head capsule gap is **0.085 m at impact** (0.633 s, 0.071 m at 0.650 s), and A's elbow stays
  nearly locked instead of the sheet's ~44° bend at frame 38; B's head moves back only after the hand passes.
- `vertical_suplex` — the defender stays held upside down aloft for about 2.4 s (0.9–3.3 s), which matches the
  intended vertical hold but makes the hit feel very slow; not a name mismatch.
- `titan_pile_slam` — the strip still reads as a tombstone piledriver; the "Sit-Out" part is absent (A drops to
  both knees), as the previous audit noted.

## Verification

- `pnpm move:strip <id> hit` (linked real roster packs) and `pnpm move:strip <id> --reference hit` (1.80 m
  reference rigs) completed for all 17 integrated moves; pictures are under `node_modules/.cache/`
  (`<id>-hit.png`, `<id>-hit-reference-medium-medium.svg`).
- `pnpm move:clips moves/<id>.json` and the 1/60 s reference-rig measurement ran for the three selected moves and
  the runner-ups.
- No move files were edited; `git status` shows only the added doc (plus the pre-existing untracked
  `assets/3d/packs`, not staged).
- Real-roster strips are diagnostic pictures, not a full match; joint/gap numbers are from the 1.80 m reference
  rigs (medium/medium).
