# Camel clutch / mat hold family: completed gate validation

Refs #279. The base move follows `docs/moves/camel_clutch.md`: 264-frame anatomy sheet at 60 fps,
compiled to 133 rendered poses at 30 fps. Other mat holds need their own sheets and contact paths;
this is not a claim that all nine variants are built. New standalone `families/mat_hold.py` uses
existing posing/replay operations only, and no shared code or rule tolerances changed.

## Measurements before rendering

Actual native pose validator: 133 frames, **0 errors / 3 warnings**. Both actors' lowest mesh points
are at the mat each sampled frame, and both planted feet meet the original support/slide windows.
Direct sampled B pelvis + upper-thigh mesh heights: ~1.06cm at rest, effectively zero through the
hold. In an early physically green candidate, tracking ten actual midline front-chest mesh vertices
revealed only 21.4cm sternum lift; this did not meet the anatomy table's 36cm. Increasing lower-torso
arch while repositioning the seated attacker and routing forearms outside the cheeks gave 36.98cm
lift at output f42 (sheet f84, target 36cm) and 37.35cm max sampled, pelvis still grounded. The same
vertices' mean Z was 1.92cm prone and 38.90cm at full hold. No rule was weakened to achieve this.

Final actual capsule gap ranges (negative is contact overlap):
- Upper-arm catches: -1.55 to -0.18 cm (both sides).
- B upper arms over A thighs: -1.14 to +2.30 cm.
- Hands to B head, fitted as hands on sides of jaw with fingers inward: -6.23 to +0.12 cm.
- A seat / B lower back: +1.73 to +5.44 cm proxy gap.

All use the unchanged rule tolerances. The arm grips, hooked thighs, chin clasp, seat support,
planted feet, chest-first release landing are directly represented by the rules. Pose review sampled
actual rendered frames at the start, catch/hold, late hold, release/recovery: A sits astride B, B's
upper torso rises in a visibly curved arch instead of only raising the head. Side camera can obscure
the far arm; independent artistic review is needed. No new overlap cap, no fabricated numerical score.

Warnings retained: slight non-contact overlap in 11 frames; A four pop frames up to 50 cm/frame2;
B four pop frames up to 35 cm/frame2. No game logic, dist/version, save migration or shared changes.
Official baseline update passed; seven existing baseline files are byte-identical to their main blobs.
Independent `builder_replay.sh camel_clutch` on the fresh verified original rig: exact spec comparison, 133 frames EQUIVALENT, worst 0.0000 mm. Rule unit tests: 28 passed. pnpm check not run (full game dependencies not available in constrained
Blender-only verified snapshot).

## Full gate status

`tools/blender/check_move.sh camel_clutch v1` was run unmodified on the final pose, one-thread
software renderer with writable workspace TMPDIR. Blender was killed (exit 137) partway through
rendering; outer gate exit 1, **GATE FAIL (camel_clutch): render/validate exit 137**. This was not a
validator failure. That first attempt did not pass. After the other worker finished all Blender probes and renders,
we obtained an exclusive renderer window and retried the same unmodified gate. No source, rule,
resolution or frame-rate change was needed. The actual full run completed with exit 0:

```
RENDERED 133 frames
VALIDATION PASS: 0 errors, 3 warnings
camel_clutch builder vs replay: EQUIVALENT: worst 0.0000 mm at frame/actor/bone None, 133 frames
[all 8 pose baselines EQUIVALENT, worst 0.0000 mm]
Ran 28 tests in 0.076s
OK
GATE PASS (camel_clutch): evidence in docs/evidence/blender/camel_clutch_v1.gif
```

Full GIF has 133 real frames; the 18-frame sheet was inspected. All raw alpha bounding boxes
were inside the canvas (zero edge clipping). The sequence reads a prone B, step astride, arm catch,
seated hold with broad high chest arch and irregular leg struggle, chin/arm release and dismount.
Side projection partly hides the far arm; the three warnings remain visible and independent
artistic approval is needed. The earlier five-frame diagnostic evidence remains separate and
is not the full animation. No shared source change or rule relaxation. Ready for independent review;
not merged by Dot.

Model: gpt-6.2-astra

## v2 — Duet review corrections

The four review findings at `4c01d729` were addressed in the same branch. All fixes were tested on
actual Blender geometry and the full final sequence; the original active contact/ground rules stay
in force, and additional planted windows enforce each stationary approach/dismount support foot.

1. **Visible face:** asymmetric clasp routes the near wrist lower and the far supporting arm around
   the head; neck extension is split into the neck and head to preserve the neck angle while moving
   the head clear. Orthographic camera ray casts against the actual evaluated mesh count only
   camera-visible B head vertices, then whether A occludes them. Unoccluded fraction f42 35.3% ->
   65.2%, f60 37.1% -> 65.9%, f78 64.4% -> 74.1%, f98 71.0% -> 80.2%. This is a geometry diagnostic,
   not a pixel-area percentage or review score. The actual consecutive f40–44 and f58–62 GIF
   frames show forehead, eye/nose silhouette above the near clasp; part of the chin is held, as
   intended. The fixed side view still hides some far-side detail.
2. **Near-side dismount:** negative-y (near/right) foot steps first, then left/far foot crosses above
   B and lands near-side. Final both feet are visibly in front of B (f125–132); no switch to far side.
3. **No slide:** separate lifted foot tracks on entry and exit. Actual per-frame sole/ankle samples:
   grounded supports move at most 0.7cm between frames; the near swing lifts 2.4–7.3cm, far swing
   4.2–12.4cm in approach. Dismount near swings 4.5–13.5cm, far sole rises 54.7cm to clear B,
   then lands; the supporting foot stays anchored. Inspected consecutive actual GIF frames f0–9,
   f112–132. Added independent planted windows for both feet during approach and dismount, and
   extended final support to the last rendered frame. No relaxation of existing tolerances.
4. **B's forearms:** apply the table's elbow flexion to the measured upper-arm vector, pointing the
   forearm downward outside the corresponding thigh/shin; release unfolds the arms before landing.
   Actual flexion f42 32.7°, f60 37.8°, f85 39.1°, f97 44.5° (previous ~15.7–22.8°), wrist
   14.2–17.6cm below elbow during sampled hold. Far forearm routes around the shoulder. The actual
   final render shows hands hanging down along the shin, not horizontal balls at knees.

The earlier accepted chest measurement remains 36.98cm at bite (36cm target) with 37.35cm maximum
sampled lift; pelvis/upper-thigh mesh remains grounded at sampled hold and release points, initial
and final 1.06cm. The updated unchanged full gate completed exit 0:

```
RENDERED 133 frames
VALIDATION PASS: 0 errors, 3 warnings
camel_clutch builder vs replay: EQUIVALENT: worst 0.0000 mm at frame/actor/bone None, 133 frames
[all eight baselines EQUIVALENT at 0.0000 mm in the tested branch snapshot]
Ran 28 tests in 0.045s
OK
GATE PASS (camel_clutch): evidence in docs/evidence/blender/camel_clutch_v2.gif
```

Actual v2 GIF has 133 frames and no edge-touching rendered pixels; inspected the complete 18-frame
sheet and the consecutive frame groups listed above. Warnings explicitly retained: 22 slight
non-contact overlap frames near catch/release, 8 A pop frames up to 50cm/frame², 2 B pop frames up
to 35cm/frame². No hold-frame collision warning remains. Independent artistic review still required.
No shared source/version/dist/save change or merge by Dot. Main has since gained the independently
validated running lariat and optional strike/slam channels; neither existing core, original rig,
render/validator, nor camel-clutch dependencies changed. The v2 full gate was run on the exact
camel-clutch repair before syncing the nonoverlapping main advances.

Model: gpt-6.2-astra
