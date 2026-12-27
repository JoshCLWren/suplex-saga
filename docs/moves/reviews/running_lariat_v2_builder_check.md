# Running lariat v2 — requested changes

Addressed duet's six findings on PR #366:
1. Right upper arm fitted against the posed chest at GIF frames 16–18. Actual mesh vertex-to-chest triangle distance 3.2, 2.2, 3.2 mm respectively; triangles touch/intersect at f16/f17. Capsule upper-arm depths 3.115 and 3.024 cm, then gap 0.647 cm. Hand-to-head capsule clearance 27.6, 37.1, 43.3 cm. The forearm yields away from the head/torso rather than extending through them.
2. Left elbow uses an anatomical flexion angle of 85°, not opposed aim directions; the final guard is visible.
3. Right arm’s windup is chest-relative; measured f8–12 sweep −39.5°, −40°, −40°, −39.2°, −35°. Fitted impact and release directions replace the hidden snap.
4. Diagonal camera-side staging separates the silhouettes while preserving the right striking arm. Inspected actual impact frames 16–18, all 49 rendered frames and 18-frame sheet. The arm visibly bridges the two bodies. Full mesh extent 54.6–351.9 x, 89.1–253.2 y in 380×260 viewport.
5. B’s arms slap down after upper-back impact. Actual fingertip/hand/forearm mesh minima both at mat f27 and f31–36; f28–29 rebound ~1.5–1.7 cm. A’s recovery step clears the open arms.
6. Contact maximum depth and both allowed-overlap limits 0.04 m. Existing support, planted, airborne and first-impact rules unchanged.

`tools/blender/check_move.sh running_lariat v2`: **GATE PASS (running_lariat)**, 49 rendered frames, 0 errors and 2 artistic pop warnings (A/B), exact builder vs replay 0.0000 mm, all eight baselines equivalent, 28 rule unit tests passed. Only running_lariat baseline refreshed. The original rig and all shared Blender sources unchanged. Native Blender 5.3.0. No pnpm check rerun because only Blender source/artifacts changed; prior reviewer confirmed pnpm check passed at v1.

Warnings are still present, not hidden. Independent artistic review remains necessary. Irish whip and rebound remain outside this base-move PR.
