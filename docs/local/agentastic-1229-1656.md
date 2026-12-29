# Agentastic: three extracted moves that miss their names (December 29, 17:04 CT)

Branch: `dot/local-agentastic-1229-1656`. Issue: #618 (claimed 16:57 CT).

No move JSON, `dist/` or `assets/` was changed. No server was started. All pictures are the offline
`--reference` capsule strips (1.80 m reference rigs), not real roster meshes or a game match.

## What I inspected

Rendered the 24 posed extracted moves with `pnpm move:strip <id> --reference hit`, compared each strip
with its sheet in `docs/moves/<id>.md`, and measured the named `press` contact pairs at their authored
impact keys on the same reference rigs (capsule surfaces; negative means overlap). Selected the three
with the largest, visibly obvious misses:

| Move | Contact | Key | Capsule gap at impact | Worst nearby key |
| --- | --- | --- | ---: | --- |
| `big_boot` | `sole` (right foot → head) | 0.500 s `impact` | **32.1 cm** | 23.6 cm at 0.567 s `sole_end` |
| `superkick` | `staged_sole_proximity` (left foot → head) | 0.500 s `impact` | **19.6 cm** | 11.3 cm at 0.533 s `f_16` |
| `stomp` | `stomp_one` / `stomp_two` (right foot → chest) | 0.633 s `impact`, 0.867 s `f_26` | **19.4 cm** both | never closer than 14.1 cm |

The covers/reactions of the other extracted strikes are near-contact on the same measure (for example
`blaze_chop` and `knife_edge_chop` overlap by 2.3 cm; `haymaker` 8.5 cm; `running_big_boot` overlaps
5.7 cm). These three are outliers, not a general tool-noise result.

## 1. Big Boot: the sole stops at the chest, a full step short of the face

**Strip:** at 0.500 s `impact` the blue right foot reaches only the orange man's chest height; there is a
visible horizontal gap to the head. The gap stays 23.6 cm at 0.567 s `sole_end`, then opens as B falls.

**Positions (medium reference rig, x = forward, y = up, metres):**

- A right foot capsule: `(-0.05, 1.41) → (-0.09, 1.54)`
- B head capsule: `(0.36, 1.68) → (0.34, 1.72)`
- B hips forward is only 0.49 m at impact (0.70 m at `frame_12`) — B has not stepped into range.
- Authored `sole` contact offset: forward 0.2661, up -0.1585, which targets 16 cm below the head center.

**Reference sheet says:** frame 29 leaves a small gap; frame 31 is **first contact, upper half of sole
meets face**; frame 31–34 keeps four frames of surface contact at the mouth/nose; "place A's heel
roughly 1.50–1.60 m above the mat and the ball of his foot at B's mouth or nose height. Adjust B's
approach distance and knee bend to meet the boot." (`docs/moves/big_boot.md`, key frames 29–35 and
Visual review).

**Suggested authoring fix (no data changed):**

- Advance B's `frame_12` and `impact` keys by about 0.25–0.30 m (hips forward roughly 0.45 → 0.20) so B
  actually steps into the boot.
- Raise/extend A's kicking right leg at `impact` and `sole_end` so the foot capsule lifts from
  1.41–1.54 m to about 1.55–1.65 m (heel around 1.50–1.60 m) and closes the remaining horizontal gap.
- Re-target the `sole` contact offset toward forward ≈ 0 and up ≈ 0 (instead of -0.16 m), so the face
  contact is where the named contact says it is. Keep the planted left foot and the four-frame yield
  before the boot clears.

## 2. Superkick: the heel reaches the chest, not the chin

**Strip:** at 0.500 s `impact` the raised blue left leg points at B's upper chest with a clear gap below
B's head; the heel never gets to jaw level and the foot is visibly short.

**Positions:**

- A left foot capsule: `(0.25, 1.53) → (0.39, 1.48)` (heel ≈ 1.48 m)
- B head capsule: `(0.69, 1.64) → (0.70, 1.68)` (centre ≈ 1.66 m)
- Horizontal gap 0.30 m; vertical gap 0.15 m; capsule-surface gap 19.6 cm.
- The contact is literally named `staged_sole_proximity` and uses offset forward 0.3008, up -0.1395.

**Reference sheet says:** "replacing the punch with a heel driven diagonally upward into B's chin";
frame 30 is **Impact, heel meets chin**; the heel-height table target at frame 30 is 163 cm; "A's left
heel and adjacent sole meet the front and underside of B's chin" (`docs/moves/superkick.md`, summary,
frame table and contact schedule).

**Suggested authoring fix (no data changed):**

- Raise the impacting left heel by about 0.12–0.15 m (to the authored ~1.63 m target) and extend the
  leg about 0.25–0.30 m further forward at `impact` (or step A ~0.20 m closer) so the sole reaches the
  chin instead of the chest.
- Change the `staged_sole_proximity` offset from forward 0.30 / up -0.14 to heel-to-chin contact
  (forward ≈ 0, up ≈ 0), and rename it from a proximity to a real press once the pose reaches.
- Keep `f_16` (0.533 s) as the retraction so the existing B recoil at 0.667 s still starts after contact.

## 3. Stomp: both "impacts" are a boot hovering about 40 cm above B

**Strip:** the blue boot is high over the orange man at 0.633 s `impact` and at 0.867 s `f_26`; there is
a large visible gap between the sole and B's abdomen. B barely folds at either moment.

**Positions:**

- A right foot capsule at `impact`: `(0.04, 0.58) → (0.15, 0.54)`
- B chest capsule (on the mat): `(0.18, 0.15) → (0.08, 0.15)`
- Vertical gap ~0.39 m; capsule-surface gap **19.4 cm** at `impact` and again 19.4 cm at `f_26`
  (`stomp_two`). Closest approach anywhere in the strip is 14.1 cm.
- Authored contacts target forward 0.2119, up -0.0752 from the chest, not the upper abdomen.
- B's chest bend is -4° at both impact keys (it only reaches +3° at 0.80 s), so the "fold around each
  impact" is also missing.

**Reference sheet says:** "drives the sole down twice onto B's abdomen"; frame 38 is **First impact,
broad sole meets upper abdomen**; frame 52 is **Second impact, same patch of abdomen**; frame 36
leaves ~11 cm of clearance and frame 38 makes contact; the failures list says a real hit needs both
distinct contact frames (`docs/moves/stomp.md`, summary, frame table and Contact/Impact sections).

**Suggested authoring fix (no data changed):**

- Lower A's right foot at `impact` and `f_26` by roughly 0.20–0.25 m (foot capsule centre to y ≈ 0.33,
  so the sole contacts the chest at y 0.15 with the 0.145 + 0.047 m capsule radii). Align the foot with
  B's chest centre.
- Set both `stomp_one` / `stomp_two` offsets to forward ≈ 0, up ≈ 0 (upper abdomen) instead of the
  current +0.21 forward / -0.08 up.
- Key B's chest fold at the same frames as each impact (it is still flat at both impact keys) and
  preserve the knee-lift clearance between the two strikes.

## Checks and limits

- `pnpm move:strip big_boot --reference hit`, `superkick`, and `stomp` all succeed and write the
  reference SVGs under `node_modules/.cache/`.
- Contact-gap measurements used the same `referenceFrames` capsules as the strips; they are approximate
  (1.80 m reference bodies, no meshes, gear, props or ring) and are advisory, not a replacement for
  the actual roster check.
- Nothing was edited in `moves/`, `dist/`, `assets/`; `moves/body_slam.json` untouched.
- Issue #618 updated with evidence and this branch.
