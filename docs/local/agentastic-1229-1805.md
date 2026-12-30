# Agentastic: three extracted moves that miss their names (December 29, 18:05 CT)

Branch: `dot/local-agentastic-1229-1805`. Issue: #618 (claimed 18:05 CT).

No move JSON, `dist/` or `assets/` was changed. No server was started. Every picture here is an offline
`--reference` capsule strip (1.80 m reference rigs), not a real roster mesh or a game match.

## What I inspected

Rendered the 24 moves that have authored clips with `pnpm move:strip <id> --reference hit`, compared each
strip with its sheet in `docs/moves/<id>.md`, and measured every authored `press` contact at its first pose
on the same reference capsules. Three moves are clear outliers for how sharply the pose misses the name and
the reference sheet:

| Move        | Contact                                        | Key                              | Capsule gap at impact | Worst nearby key              |
| ----------- | ---------------------------------------------- | -------------------------------- | --------------------: | ----------------------------- |
| `big_boot`  | `sole` (right foot → head)                     | 0.500 s `impact`                 |           **32.1 cm** | 34.6 cm at 0.567 s `sole_end` |
| `superkick` | `staged_sole_proximity` (left foot → head)     | 0.500 s `impact`                 |           **19.6 cm** | 21.4 cm at 0.533 s `f_16`     |
| `stomp`     | `stomp_one` / `stomp_two` (right foot → chest) | 0.633 s `impact`, 0.867 s `f_26` |      **19.4 cm** both | never closer than 19.3 cm     |

## 1. Big Boot: the sole stops at chest height, a step short of the face

**Strip:** at 0.500 s `impact` A's right boot is visibly below and short of B's head. The gap stays
34.6 cm at 0.567 s `sole_end`, then opens as B falls.

**Positions (medium reference rig, x = forward, y = up, metres):**

- A right foot capsule: `(-0.05, 1.41, 0.02) → (-0.09, 1.54, 0.04)`, radius 0.047
- B head capsule: `(0.36, 1.68, 0.00) → (0.34, 1.72, 0.00)`, radius 0.100
- B hips at impact: `(0.49, 0.96)` — B has not stepped into range.
- The authored `sole` contact offset is forward 0.2661, up -0.1585, so the named contact targets
  well behind and below the head.

**Reference sheet says:** frame 29 leaves a small gap; frame 31 is **first contact, upper half of sole
meets face**; frames 31–34 keep surface contact at the mouth/nose; "place A's heel roughly 1.50–1.60 m
above the mat and the ball of his foot at B's mouth or nose height. Adjust B's approach distance and
knee bend to meet the boot" (`docs/moves/big_boot.md`, key frame table, Visual review).

**Suggested authoring fix (no data changed):**

- Advance B's `frame_12` and `impact` keys about 0.25–0.30 m (hips forward roughly 0.45 → 0.20) so the
  head actually steps into the boot.
- Raise and extend A's kicking right leg at `impact` and `sole_end` so the foot rises from
  1.41–1.54 m to about 1.55–1.65 m (heel ~1.50–1.60 m) and closes the horizontal gap.
- Re-target the `sole` offset toward forward ≈ 0 and up ≈ 0 instead of 0.266 / -0.159, so the contact
  is authored at the face.
- Keep the planted left foot and the four-frame yield before the boot clears.

## 2. Superkick: the heel reaches the chest, not the chin

**Strip:** at 0.500 s `impact` A's raised left boot points at B's upper chest, clearly below the jaw.
The heel is short horizontally and vertically. The contact is named `staged_sole_proximity` and its
offset (forward 0.3008, up -0.1395) literally stages a near miss rather than a hit.

**Positions:**

- A left foot capsule: `(0.25, 1.53, -0.02) → (0.39, 1.48, -0.02)`, radius 0.047
- B head capsule: `(0.69, 1.64, 0.00) → (0.70, 1.68, 0.00)`, radius 0.100
- Capsule-surface gap 19.6 cm at `impact`; 21.4 cm at `f_16`.

**Reference sheet says:** "replacing the punch with a heel driven diagonally upward into B's chin";
frame 30 is **Impact, heel meets chin**; the heel-height target at frame 30 is 163 cm; frame 28 leaves
8–12 cm; frames 30–32 are the only contact frames (`docs/moves/superkick.md`, summary, frame table,
contacts and Impact).

**Suggested authoring fix (no data changed):**

- Raise the impacting left heel about 0.12–0.15 m to the authored ~1.63 m target and extend the leg
  about 0.25–0.30 m further forward at `impact` (or step A ~0.20 m closer) so the sole reaches the chin.
- Change the `staged_sole_proximity` offset to heel-to-chin contact (forward ≈ 0, up ≈ 0) and rename it
  to a real press once the pose reaches.
- Keep `f_16` as the retraction so B's recoil at `f_20` still starts after contact.

## 3. Stomp: both "impacts" are a boot hovering about 40 cm above B

**Strip:** at 0.633 s `impact` and 0.867 s `f_26` A's boot hangs high over B's abdomen with a large
visible gap; B stays almost flat instead of folding around either strike.

**Positions:**

- A right foot capsule at `impact`: `(0.04, 0.58, 0.24) → (0.15, 0.54, 0.18)`, radius 0.047
- B chest capsule: `(0.18, 0.15, 0.21) → (0.08, 0.15, 0.34)`, radius 0.145
- Vertical gap ~0.41 m; capsule-surface gap **19.4 cm** at `impact` and again 19.4 cm at `f_26`
  (`stomp_two`). Closest approach anywhere in the strip is 19.3 cm at `f_28`.
- B's `chest.bend` is -4.4° at `impact`, -1.1° at `f_20`, and only reaches +2.9° at `f_24` (0.80 s),
  so the fold is late/missing at both impact keys.
- The authored contacts target forward 0.2119, up -0.0752 from the chest.

**Reference sheet says:** frame 38 is **First impact, broad sole meets upper abdomen**; frame 52 is
**Second impact, same patch of abdomen**; frame 36 leaves ~11 cm of clearance; frame 40 compresses 3 cm
and B curls upward; the failures list requires the boot to meet the moving abdominal surface and B to
contract at each impact (`docs/moves/stomp.md`, summary, frame table and Impact).

**Suggested authoring fix (no data changed):**

- Lower A's right foot at `impact` and `f_26` by roughly 0.20–0.25 m (foot capsule centre to y ≈ 0.33,
  so the sole meets the chest surface at y ≈ 0.15–0.27 m) and align it over B's chest.
- Set both `stomp_one` / `stomp_two` offsets to forward ≈ 0, up ≈ 0 (upper abdomen) instead of
  +0.21 forward / -0.08 up.
- Key B's chest fold at each impact frame (positive bend at `impact` and `f_26` plus the compression
  keys) and keep the 30 cm+ knee-lift clearance between the two strikes.

## Press-contact gaps for all 24 clipped moves

Every `press` contact at its first pose on the medium reference rigs (negative = capsule overlap):

| Move / contact                                 | Gap (cm) |
| ---------------------------------------------- | -------: |
| `big_boot` / `sole`                            |     32.1 |
| `superkick` / `staged_sole_proximity`          |     19.6 |
| `stomp` / `stomp_one` and `stomp_two`          |     19.4 |
| `iron_forearm` / `forearm`                     |     13.8 |
| `quick_jabs` / `jab`                           |     12.4 |
| `elbow_smash` / `elbow`                        |     11.7 |
| `european_uppercut` / `uppercut`               |     11.6 |
| `running_lariat` / `lariat_chest`              |     10.5 |
| `haymaker` / `haymaker`                        |      8.5 |
| `titan_pile_slam` / `shoulder_l`, `shoulder_r` |      7.0 |
| `leg_drop` / `thigh`                           |      4.3 |
| `top_rope_splash` / `cover`                    |      3.5 |
| `blaze_chop`, `knife_edge_chop` / `chop`       |     -2.3 |
| `running_big_boot` / `boot_chest_silhouette`   |     -5.7 |

## Checks and limits

- `pnpm move:strip big_boot --reference hit`, `superkick`, `stomp` and the other 21 clipped moves all
  succeed and write reference SVGs under `node_modules/.cache/`.
- Contact gaps use the same `referenceFrames` capsules as the strips. They are approximate (1.80 m
  rigs, no meshes, gear, props or ring) and advisory, not a replacement for the actual roster check.
- All three are still Drafts; nothing in `moves/`, `dist/` or `assets/` was touched, and
  `moves/body_slam.json` is untouched.
- Issue #618 updated with this evidence and branch.
