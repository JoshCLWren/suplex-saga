# Agentastic audit: extracted moves that look least like their names (December 30, 00:18 CST)

Branch: `dot/local-agentastic-1230-0014`, claimed on issue #618. No move data changed, `moves/body_slam.json`
untouched, no `dist/` or `assets/` staged, no server left running.

## Method

- Rendered all 17 integrated real-clip extracted moves (`docs/extraction-integrity-618.md`) with
  `pnpm move:strip <id> hit` on the linked real roster packs (`assets/3d/packs`, Chrome, default pair) and with
  `pnpm move:strip <id> --reference hit` on the 1.80 m reference rigs (`medium`/`medium`).
- Compared the strips against each `docs/moves/<id>.md` reference sheet, ran `pnpm move:clips moves/<id>.json`,
  and measured joint positions plus the closest cross-wrestler capsule gap at 1/60 s on the 1.80 m reference rigs
  (a temporary script outside the repo; capsule numbers are reference-rig estimates, not roster meshes).
- Pictures are in `node_modules/.cache/` (`<id>-hit.png` and `<id>-hit-reference-medium-medium.svg`). No move
  data changed; the three files pass `pnpm move:check`.

The three that read least like their names:

## 1. `big_boot` (Big Boot) — the boot never gets near B's face

At `impact` (0.500 s, sheet frame 33) A's right ankle is at forward -0.05 m / up 1.41 m and the ball of the boot
is at forward -0.09 m / up 1.54 m. B's head is at forward 0.36 m / up 1.68 m. The boot is about **0.45 m short of
B's face** and lands around chest/guard height; B's chest and head are already recoiling in the strip, so it reads
as a high push kick / body kick rather than a boot to the face. Across the whole hit the closest cross-wrestler
capsule gap is **12.6 cm** (at 0.700 s, `right_foot` vs `left_thigh`), `move:clips` reports **0 cross-wrestler
overlaps**, and the closest gap at `impact` is 29.9 cm.

The sheet (`docs/moves/big_boot.md`, frames 29–35) requires the broad sole across B's mouth and nose with the heel
at 1.50–1.60 m and four frames of yielding face contact; it explicitly says to adjust B's approach distance and
knee bend to meet the boot.

Suggested authoring fix:

- Raise the `rightFoot` target by about +0.10–0.15 m and move it forward about +0.25–0.30 m at `impact` and
  `sole_end` (current target forward 0.03 / up 1.46 at `impact`, 0.01 / 1.50 at `sole_end`), so the ball of the
  boot sits at B's mouth/nose (~1.65–1.70 m up, forward ~0.30–0.36 m), or advance B's approach ~0.25–0.30 m and
  deepen his knees, keeping A's left support foot planted.
- Re-target the `sole` contact (currently `right_ankle` → `head`, offset forward 0.2661 / up -0.1585) to the
  mouth/nose and stretch it over `impact`→`sole_end` so contact holds while B's head yields.
- Delay B's torso/head recoil until the boot's first contact so he does not start falling before being hit.

## 2. `kneeling_side_slam` (Kneeling Side Slam) — A never kneels

At `impact` (1.233 s) A's hips are at **0.50 m** with both feet planted on the mat (foot targets `up: 0`); A's
left knee is **0.17 m** and right knee **0.28 m** high. Across the hit the lowest knee joint is ~0.07 m in a
transient crouch, never a knee-down. The strip shows a deep squat, an upside-down lift and a standing drop with A
on both feet throughout.

The reference sheet itself (`docs/moves/kneeling_side_slam.md`) says **"A stays standing throughout"** and its key
pose table only asks A to bend his knees and absorb on his feet. The extracted poses match that sheet, so the
name and ID are what disagree with the motion. `move:clips` also reports 51 capsule overlap intervals here
(e.g. A's left hand 8 cm inside his own belly at 0.767 s).

Suggested authoring fix (needs an owner naming decision):

- Recommended and cheapest, matching the reviewed sheet: rename the move/ID to a side slam (for example
  `side_slam`) and drop "Kneeling" from the display name; the existing poses then match the name.
- If the name is intended: key a real knee-down at the drop (A's hips ~0.30 m, both knee joints ~0.08–0.10 m at
  `impact`, hold through ~1.30 s, then stand) and lower B's landing to match. Clean up the hand/chest self
  overlaps at the same time.

## 3. `titan_pile_slam` (Sit-Out Tombstone Slam) — B is thrown flat ahead instead of dropped folded at A's knees

From `frame_39` (1.300 s) to `impact` (1.433 s), B's pelvis moves from forward 0.59 m / up 1.19 m to forward
**1.32 m** / up 0.29 m, and B's head ends at forward **1.95 m** / up 0.17 m. A's pelvis is at forward 0.49 m, so
B's pelvis is **0.83 m ahead of A's** (head 1.46 m ahead) and B's chest has `bend: 0` throughout: B slides flat
ahead instead of folding over A's knees. A's own knee drop is close (left knee 0.07 m, right 0.11 m at impact),
but the "Sit-Out" part is also absent — A drops onto both knees, never sits out.

The sheet (`docs/moves/titan_pile_slam.md`, frames 85–90) calls for A's knees to touch first, then B's shoulder
blades to strike at A's knees with B's hips at 37 cm and a ~105° hip fold, B's legs passing beside A's torso as he
unrolls.

Suggested authoring fix:

- Pull the `waist_l_end` and `impact` B landmarks back roughly 0.6–0.7 m (e.g. impact hips forward ~0.60–0.65,
  up ~0.37) so B's shoulders land at A's knees rather than a body length ahead.
- Key the ~105° hip fold (`defender.chest.bend`) through impact and keep B's legs folded over his chest until
  after the shoulder contact instead of lifted at 1.03–1.05 m.
- Keep the waist lock closed a little longer so B does not separate from A before the downward drive; fix the
  9 cm self-overlap (`move:clips` at 0.700–1.267 s).

## Runner-ups (measured, not selected)

- `elbow_smash` — closest gap is **+8.9 cm** (`right_upper_arm` vs `head` at 0.400 s); the elbow stops short of
  B's head and `move:clips` reports 20 self-overlap intervals. It still reads as an elbow.
- `haymaker` — the strip shows a fairly straight right-hand swing/slap to the face (closest gap 7.1 cm) rather
  than the sheet's camera-side bent-elbow rear-hand roundhouse; it still reads as a punch.
- `quick_jabs` — one authored jab despite the plural name (the sheet itself describes one fast left jab).
- `european_uppercut` — closest gap -1.5 cm at 0.633 s on B's upper arm, and the 0.700 s `impact` key is ~9 cm
  short; the pose still reads as an uppercut.
- `vertical_suplex` — the defender stays inverted aloft for ~2.4 s (0.9–3.3 s), which matches the intended
  vertical hold but makes the hit feel slow.

## Verification

- `pnpm move:strip <id> hit` (real roster) and `pnpm move:strip <id> --reference hit` completed for all 17
  integrated moves; strips are under `node_modules/.cache/`.
- `pnpm move:clips moves/<id>.json` and the 1/60 s cross-capsule scan ran for the three selected moves and the
  runner-ups.
- `pnpm move:check moves/big_boot.json moves/titan_pile_slam.json moves/kneeling_side_slam.json` passes; no move
  data changed.
- Real-roster strips are diagnostic pictures, not a full match or size-pair check; joint/gap numbers are from the
  1.80 m reference rigs.
