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
