# Agentastic: three extracted moves that miss their names (December 29, 19:15 CT)

Branch: `dot/local-agentastic-1229-1915`. Issue: #618 (claimed 19:16 CT,
https://github.com/JoshCLWren/suplex-saga/issues/618#issuecomment-8205855560).

No move JSON, `dist/` or `assets/` was changed and `moves/body_slam.json` was not touched. No server was
started. Every picture here is an offline `--reference` capsule strip (1.80 m reference rigs), not a real
roster mesh or a game match.

## What I inspected

Rendered every move that has an authored `hit` clip with `pnpm move:strip <id> --reference hit` (25 moves),
compared each strip with `docs/moves/<id>.md`, and measured the named contacts and key body positions on the
same reference capsules. I skipped the moves already audited or claimed (`big_boot`, `superkick`, `stomp`,
`iron_forearm`, `elbow_smash`). The other clipped moves read like their names; the three that visibly do not
are below, ordered by how clearly the defining action is missing.

## 1. Camel Clutch: the hold never lifts B and the hands stop on his back

**Strip:** at 0.600 s `tableau` and 1.480 s `hold` A sits upright over B, whose torso stays flat on the mat.
A's arms reach forward and down to the middle of B's back instead of around his jaw. There is no point in the
clip where B's back arches or his chest lifts.

**Positions (medium reference rig, x = forward, y = up, z = right, metres):**

- A hands at `tableau`: `(0.35, 0.53, ±0.19)`; at `hold`: `(0.34, 0.55, ±0.19)`.
- B head at `tableau`: `(0.84, 0.25, 0.00)`; at `hold`: `(0.83, 0.27, 0.00)`. Hand-to-head distance is
  **0.59–0.60 m**; B's neck is at `(0.76, 0.27)`.
- B chest capsule centre height is 0.19 m at `tableau` and 0.20 m at `hold`, only **4–5 cm** above his
  resting prone 0.15 m.
- A's hips sit at forward -0.12 while B's hips are at 0.12 and B's belly at 0.26, so A sits about 0.24 m
  behind B's pelvis, over the upper legs rather than across the lower back.
- The only authored contact is `seat` (`attacker.hips` → `defender.lower_back`); there is no chin or jaw
  contact at all.

**Reference sheet says:** A sits across B's lower back immediately above the pelvis and cups B's lower jaw
with one hand, reinforcing it with the other (frames 60–202, chin clasp weight 1). B's chest rises **36 cm**
and the torso opens to 50° at frame 84 (*hold bites*); the spine lifts from the grounded pelvis, not just the
head (`docs/moves/camel_clutch.md`, key frame table, Contacts and Impact).

**Suggested authoring fix (no data changed):**

- Move A's seat forward by roughly 0.25–0.35 m so the hips sit over B's lower back (forward ≈ 0.10–0.20),
  not on the upper legs; keep the feet planted outside B's ribs.
- Add a `chin` / `jaw` grip contact that puts both hands around B's jaw at about `(0.75–0.85, 0.25–0.35)`
  and keys the elbows drawn back; the existing `seat` can stay as the support contact.
- Key B's chest bend strongly away from flat during `tableau` → `hold` so the chest rises to the authored
  ~0.30–0.36 m (torso ~50°) while the hips stay pinned at 0.16 m, then settle on `release`.

## 2. Sit-Out Tombstone Slam (`titan_pile_slam`): B is flung almost a metre away at the impact

**Strip:** at 1.433 s `impact` A is kneeling/sitting on the left of the frame and B is lying flat on the right
with a wide empty gap between them. In the 1.400 s `waist_l_end` still they are already a body-length apart,
and B is no longer folded at all.

**Positions:**

- At 1.433 s `impact` (sheet frame 86): A hips `(0.49, 0.41, -0.21)`, A right knee/thigh around
  `(0.33–0.45, 0.26)`.
- B hips `(1.30, 0.29, 0.05)`, B chest `(1.64, 0.23, 0.21)`, B head `(1.97, 0.17, 0.36)`.
- A hips → B hips separation is **0.81 m** (0.83 m horizontally); A hips → B chest is **1.15 m**.
- At sheet frame 86 the authored B hips are only 0.29 m high, already unrolled to pitch 260°, whereas the
  sheet has B folded (~105°) with **hips at 37 cm** and shoulders landing right at A's knees.
- Between 1.267 s and 1.433 s B's hips travel from forward 0.37 to 1.30 m (~0.93 m in 0.17 s) while A sits
  down at 0.49 m — a fling, not a sit-out drop.

**Reference sheet says:** A stops B inverted against his chest, hops, and drops onto both knees. A's knees
strike first at frame 85, B's shoulder blades strike at frame 86 with **hips 37 cm up**, and B's folded legs
pass beside A's torso as he unrolls (*titan_pile_slam.md*, frames 74–90, Contacts and Impact).

**Suggested authoring fix (no data changed):**

- Pull B's landing position back about 0.7–0.8 m so B's upper back/shoulder blades land directly at A's
  knees (`x` ≈ 0.25–0.45) and remove the +0.9 m forward translation between `frame_39`, `waist_l_end` and
  `impact`; the landing offset should be mainly the ~25° turn toward the camera, not a throw forward.
- Keep B's hips near **0.37 m** and fold him (~105°) at `impact`, then unfold in place after the shoulders
  hit; the current `impact` pose has him flat at 0.29 m.
- Keep the waist-lock bend/arms until the downward drive starts so B stays with A instead of separating
  before 1.4 s.

## 3. Leg Drop: the thigh passes beside the chest, not across it

**Strip:** at 1.067 s `impact` A is seated, but the right thigh runs past the near edge of B's chest and his
boot stays up and off to the side; the two body silhouettes read as side-by-side instead of the leg lying
across B's upper chest.

**Positions:**

- A right thigh capsule at `impact`: `(-0.10, 0.12, -0.04)` → `(0.31, 0.27, -0.03)` (centre
  `(0.11, 0.20, -0.03)`).
- B chest capsule: `(0.41, 0.15, 0.20)` → `(0.30, 0.15, 0.31)` (centre `(0.35, 0.15, 0.26)`).
- The thigh/chest centres are **0.29 m apart laterally (z)**; the nearest capsule surfaces are only 4.3 cm
  apart, so the thigh grazes the near edge of the chest instead of crossing its middle.
- A's right hip (thigh start) is about **0.54 m** from B's chest centreline; the sheet asks for A's right
  hip **30–35 cm** from B's chest centreline. A's right boot sits at `(0.71, 0.47, -0.05)`, also ~0.31 m
  off B's chest line in z.
- The authored `thigh` contact offset is `right: -0.3795`, which stages the contact about 0.38 m to the
  side of the chest.

**Reference sheet says:** at frame 64 the back of A's right thigh lands across B's upper chest with the
lower leg projecting beyond B's near shoulder, A's buttocks landing beside B, and A's right hip
30–35 cm from B's chest centreline (*leg_drop.md*, Impact and contacts).

**Suggested authoring fix (no data changed):**

- Move A's seated hips about 0.15 m closer and shift the leg toward B in z so the right thigh crosses the
  upper chest (roughly centred around B's chest line at z ≈ 0.20–0.30), not beside it.
- Change the `thigh` contact offset from `right: -0.3795` to roughly `right: -0.15 … -0.20` so the contact
  is authored across the sternum, and keep the knee slightly unlocked so the boot projects beyond B's near
  shoulder near the mat.
- Keep the 0.47 m boot elevation and 118° thigh elevation from the sheet; the fix is lateral placement and
  seat distance, not lowering the leg into the mat.

## Runner-ups

The other remaining clipped moves miss a named `press` contact less severely (same 1.80 m reference rigs):

| Move / contact | Surface gap at `impact` |
| --- | ---: |
| `quick_jabs` / `jab` (0.200 s) | 12.4 cm |
| `european_uppercut` / `uppercut` (0.700 s) | 11.6 cm |
| `running_lariat` / `lariat_chest` (0.533 s) | 10.5 cm |
| `haymaker` / `haymaker` (0.633 s) | 8.5 cm |

`quick_jabs` is the worst of these: all four jabs are 12.4 cm short and the `jab` contact is offset 16.6 cm
sideways (`right: -0.1665`), so the fists never reach B's face. If Josh wants a fourth pass, re-target
`jab` toward B's lower cheek with forward ≈ 0 and right ≈ 0.

## Checks and limits

- `pnpm move:strip camel_clutch --reference hit`, `titan_pile_slam`, `leg_drop` and the other 22 clipped
  moves all render; reference SVGs are written under `node_modules/.cache/`.
- All positions and gaps are from the same `referenceFrames` capsules as the strips (1.80 m rigs, no
  meshes, gear, props or ring). They are advisory and are not a replacement for the real roster check.
- All three are still Drafts; `moves/` is unchanged (including `moves/body_slam.json`), no `dist/` or
  `assets/` was staged, no server was started, and nothing was merged or promoted.
- Issue #618 updated with this evidence and the branch.
