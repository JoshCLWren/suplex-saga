# Agentastic audit: extracted moves that look least like their names (December 29, 10:06 PM CST)

Branch: `dot/local-agentastic-1229-2157`, claimed on issue #618. No move data changed; `moves/body_slam.json`
untouched; no `dist/` or `assets/` staged; no server started.

## Method

- Rendered all 17 real-clip extracted moves (the integrated set in `docs/extraction-integrity-618.md`) with
  `pnpm move:strip <id> hit` on the linked real roster packs (`assets/3d/packs`, Chrome, default pair Alembir
  Calx vs Arjun Deshmukh) and with `pnpm move:strip <id> --reference all` on the 1.80 m reference rigs.
  The reference strip is capped at 12 cells, so it only shows the first 12 keys of longer moves; the real-roster
  strip shows every key pose and was used for moves with more than 12 keys.
- Compared each strip with its `docs/moves/<id>.md` sheet, ran `pnpm move:clips moves/<id>.json`, and measured
  posed joint positions and the closest cross-wrestler capsule gap (1/60 s samples, reference rigs) at the named
  hit keys. Capsule and joint numbers are on the 1.80 m reference rigs, not the roster meshes.
- Generated pictures stay in `node_modules/.cache/` (`<id>-hit.png` and `<id>-hit-reference-medium-medium.svg`).

Earlier audits on #618 (19:16 and 20:42 CT) flagged some of these from the reference strips alone; this pass
re-checks the current files with the real roster models and adds a contact-gap scan. The three that still read
least like their names:

## 1. `titan_pile_slam` (Sit-Out Tombstone Slam) — B is thrown a body-length away instead of landing at A's knees

At `impact` (1.433 s, sheet frame 86) A's pelvis is at forward 0.49 m / up 0.44 m and B's pelvis is at
forward 1.32 m / up 0.29 m (pitch 260°), with B's head at forward 1.95 m / up 0.17 m. B is **0.83 m in front of
A's pelvis** and roughly 1.4 m head-to-head, lying flat; B's hips travel 0.73 m forward and 0.90 m down between
`frame_39` (1.300 s, forward 0.59 / up 1.19) and `impact` (1.433 s). The real-roster strip shows A on one knee
behind and B flat on his back well ahead, legs up, as if thrown forward rather than dropped at A's knees.

The sheet (frames 80–88) calls for B's shoulder blades to strike at A's knees with B's torso ~250° and hip fold
~105° (B hips 37 cm, A knees 136° at hips 41 cm), then B folds over himself; A's knee drop is right (A hips
0.44 m, knees 0.07/0.11 m), but B's landing position and fold are missing.

Suggested authoring fix:

- Pull the `waist_l_end` (1.400 s) and `impact` (1.433 s) B pelvis landmarks back ~0.6–0.7 m so B lands around
  A's knees (near forward 0.5–0.6 m), keeping the current pitch ~250–260° and B hips ~0.30–0.37 m.
- Key the hip fold near 105° at `impact` so the legs fold over B's chest, and keep B's head clear of the mat
  (current head is at 0.17 m, which is already close to the allowance).

## 2. `big_boot` (Big Boot) — the boot never reaches B; he starts falling anyway

At `impact` (0.500 s, sheet frame 33) the right foot target is `forward 0.03, up 1.46, right 0.01`; on the
reference rigs the ankle (`foot_r`) sits at forward -0.054 / up 1.407 m and the ball (`ball_r`) at forward -0.088
/ up 1.544 m, while B's head is at forward 0.358 / up 1.682 m. The ball is ~0.45 m from the head centre and
~0.25–0.30 m short of B's torso. The capsule scan reports **0 cross-wrestler overlap intervals** for the whole
hit: the closest approach is a **12.6 cm gap** (`right_foot` ↔ `left_thigh`) at 0.700 s, and at the impact key
the closest gap is **29.9 cm** (`right_shin` ↔ `chest`). Both the reference strip and the real-roster strip show
the boot hanging in front of B with clear air between them while B's chest, head and arms are already recoiling
(chest bend -3° at impact). At `sole_end` (0.567 s) the foot target repeats at forward 0.03 / up 1.46, so the
gap does not close.

The sheet says the sole must meet B's mouth/nose with A's heel at 1.50–1.60 m, and it explicitly says to adjust
B's approach distance and knee bend to meet the boot.

Suggested authoring fix:

- Raise the right foot at `impact`/`sole_end` to about up 1.58–1.65 m (ball at mouth/nose; heel 1.50–1.60 m)
  and move the foot target forward to about forward 0.20–0.30 m; or advance A's hips and B's approach so the two
  meet, keeping A's leg length and planted left foot.
- Re-target the `sole` contact offset to the mouth/nose and span `impact`→`sole_end` so contact holds while B's
  head yields; delay B's torso/head recoil until the first contact frame so he does not fly before being hit.

## 3. `kneeling_side_slam` (Kneeling Side Slam) — A never kneels

Measured over all 29 hit keys, A's knee joints bottom out at **0.14 m** (left) and **0.25 m** (right); A's hips
bottom at 0.45 m. At `impact` (1.233 s, sheet frame ~75) A's hips are 0.50 m with knees at 0.17 / 0.28 m and
both feet still planted. The real-roster strip shows A crouched over a flat B, standing on both feet, never with
a knee on the mat.

The reference sheet `docs/moves/kneeling_side_slam.md` itself says "A stays standing throughout", so the
extracted poses match the sheet and the name/ID is what disagrees (the prior 20:42 audit reached the same
conclusion).

Suggested authoring fix (needs an owner naming decision):

- Recommended, cheaper and matches the reviewed sheet: rename the move/ID to a side slam (e.g. `side_slam`) and
  drop "Kneeling" from the display name; no pose change needed.
- If the name is intended: lower A into a genuine knee-down at the drop (hips ~0.30 m, both knee joints near
  0.08–0.10 m at `impact`, hold through about 1.30 s, then stand) and lower B's landing to match.

## Runner-ups (not selected)

The contact-gap scan and strip read found a few more near-misses worth fixing during the next polish pass:

- `elbow_smash` — the elbow stops **10.4 cm** short of B's head at `impact` (0.367 s) and the closest approach
  over the hit is **8.9 cm** at 0.400 s (`right_upper_arm` ↔ `head`); the sheet says the elbow hits the jaw at
  frame 22 and B turns 22° at frame 24 (the turn already appears at 0.400 s). `move:clips` also reports 20
  self-overlap intervals, including the tucked left hand 16 cm inside A's own chest and the left forearm 19 cm
  inside the chest at impact. Fix: step A's left foot/hips in ~10–12 cm or extend the elbow target to close the
  gap, and move the left guard hand outside the chest to beside the left cheek.
- `haymaker` — the extract punches with the **right** hand (right hand at forward 0.25 / up 1.64 at impact while
  the left hand stays in guard at forward -0.31 / up 1.48), but the sheet specifies the camera-side left arm and
  a left rear-hand punch; the wind-up at 0.400 s raises the right hand to forward -1.05 / up 1.70 (above the
  head) instead of ~20–25 cm behind the shoulder at ear height, and the arm is nearly straight at contact
  (~15° elbow flexion vs the sheet's 44°). The fist also stops **8.5 cm** short at `impact` (closest 7.1 cm at
  0.650 s), and `move:clips` finds the left hand 10 cm inside A's own head and 8 cm inside the neck. Fix: mirror
  the punch to the left arm, keep the wind-up behind the shoulder, bend the elbow at contact, close the last
  ~8 cm, and move the guard hand out of the head/chest.
- `quick_jabs` — one authored jab despite the plural name (already noted in the extraction docs); minimum gap
  6.3 cm to B's guard hand at 0.233 s.
- `running_lariat` — closest approach 0.9 cm at 0.617 s and 3.0 cm at `impact`; it runs in from ~2.5 m, so it
  reads as a lariat although the impact is still slightly short.
- `european_uppercut` — contact at 0.633 s is the right hand on B's left upper arm (-1.5 cm overlap), and at the
  0.700 s `impact` key the closest gap is 9.2 cm; worth checking the fist path against the chin.

## Verification

- `pnpm move:strip <id> hit` real-roster strips and `pnpm move:strip <id> --reference all` reference strips
  completed for all 17 extracted moves; `pnpm move:clips moves/<id>.json` ran for the selected and runner-up
  moves.
- No move data, source, `dist/` or `assets/` was changed; only this report was added. No server was started.
- Reference rigs and capsule geometry only for the numbers; real-roster strips are diagnostic pictures, not
  actual match/Ready approval.
