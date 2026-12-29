# Agentastic inspection: three extracted moves that read wrong for their names (December 29)

Branch: `dot/local-agentastic-1229-1458`. Ran `pnpm move:strip <id>` (`hit`) with the linked real wrestler model
packs, inspected the generated strips and compared the pose JSON with the reference sheets in `docs/moves/`.
No move data, `dist/` or `assets/` were changed. No server was left running; the strip tool closes its temporary
server itself. All three moves below pass `pnpm move:check`.

## 1. Kneeling Side Slam (`moves/kneeling_side_slam.json`)

The strip shows A drop into a deep squat at 0.33–0.40 s (hips 0.45–0.48 m) with both feet planted, then stand for
the lift and drop. B is held across A's chest at 0.93–1.00 s (hips 1.57–1.58 m), lands at 1.23 s and A finishes
standing at hips 0.97 m. Neither knee ever reaches the mat, so the move reads as a standing side slam, not a
kneeling one.

The reference in `docs/moves/kneeling_side_slam.md` says the same: "A stays standing throughout"; the only low
pose is the scoop squat (sheet frames 19–39). The extraction is faithful to the reference; the display name and
file id are the problem (and the reference title repeats "kneeling").

Suggested authoring fix:

- Rename the move (file id, `name` and reference doc) to a standing side slam, matching the pose and the
  reference text, or
- Keep the name and author a real kneel after the drop: around 1.25–1.45 s lower A's hips to roughly 0.35–0.40 m,
  put one knee on the mat, then rise through ~1.8–2.0 s; update the reference sheet to match.

## 2. Quick Jabs (`moves/quick_jabs.json`)

The strip shows a single straight punch: `jab_start` at 0.167 s, `impact` at 0.200 s, `jab_end` at 0.233 s, then
0.57 s of recovery and guard. There is no second or third jab, despite the plural name. The reference
(`docs/moves/quick_jabs.md`) also describes one jab ("A fires one fast, straight left jab"), so the name is wrong
rather than the timing.

The extraction also punches with the wrong arm. `rightHand` moves forward from -0.15 m to +0.20 m (up 1.51 to
1.66 m) during the jab while `leftHand` stays back at -0.26 to -0.31 m; the `jab` contact row uses
`attacker.right_wrist` against `defender.head`. The reference calls for a left jab with the right hand guarding the
chin ("A's left fist starts just forward of his cheek, his right fist beside his jaw"). Both hands are also left
`open`; the reference describes fists/knuckles.

Suggested authoring fixes:

- Rename "Quick Jabs" to "Quick Jab" if one strike is intended, or add two more jab cycles (guard → extension →
  recoil at roughly 0.27 s intervals) while keeping the defender's head snap and rearward step.
- Swap the striking arm to the left hand: put `leftHand` on the forward target at `impact`, keep `rightHand` in
  guard, change the `jab` contact part to `left_wrist`, and set the hand shapes to `fist`.

## 3. German Suplex (`moves/german_suplex.json`)

The strip at 1.13–1.50 s shows A with his head on the mat instead of a shoulder bridge, and B touching down
head-first rather than on his shoulder blades. The extracted poses put A's hips at 0.63–0.70 m for the whole
bridge: `impact` (1.133 s) 0.67, `compress` 0.63, `frame_36` 0.66, `bridge` (1.233 s) 0.70, `frame_39` 0.69,
`frame_42` 0.67, `left_waistlock_end` 0.67 and `bridge_last` (1.500 s) 0.67. B's hips are 0.54–0.57 m.

The reference sheet (`docs/moves/german_suplex.md`, frames 68–90 at 60 fps) calls for A's hips at 43, 39, 46, 44
and 43 cm through the same hold, with "B's shoulder blades strike first, A completes bridge", "A's shoulders
approach mat" and "B's skull clear". At the same -132° to -135° torso pitch the extraction is 20–24 cm too high,
which leaves A's shoulders above the mat and puts his head on it.

Suggested authoring fixes:

- Lower `attacker.hips.up` in `impact`, `compress`, `frame_36`, `bridge`, `frame_39`, `frame_42`,
  `left_waistlock_end` and `bridge_last` to the reference heights (about 0.39–0.46 m).
- Adjust `attacker.pitch`, `chest.bend` and `head.nod` so his shoulders/upper back make the bridge contact and his
  head stays off the mat.
- Delay B's rotation slightly around `impact` or lift B's head/neck so `upper_back` reaches the mat before the
  skull, and keep the `first_landing` / `bridge_pin` contacts aligned to the new impact pose. Keep
  `heldPose: bridge` (1.233 s).

## How this was checked

- `pnpm move:strip quick_jabs`, `pnpm move:strip kneeling_side_slam` and `pnpm move:strip german_suplex` (plus
  comparison strips for the other extracted suplexes, presses and strikes), read as `node_modules/.cache/*-hit.png`.
- Reviewed pose times, hips, pitch and hand targets in the three JSON files against the matching `docs/moves/*.md`
  keyframe tables.
- `pnpm move:check moves/quick_jabs.json moves/kneeling_side_slam.json moves/german_suplex.json` → all `ok`.
