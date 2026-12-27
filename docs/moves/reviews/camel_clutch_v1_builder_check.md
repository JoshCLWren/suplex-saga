# Camel clutch / mat hold family: candidate validation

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
validator failure. No literal full-gate PASS exists. The diagnostic GIF and strip are five actual sampled renders (frames 0, 33, 66, 99, 132), not the complete animation or an 18-frame sheet. Exact final generated JSON is byte-identical to the validated diagnostic candidate. Source and actual measurements are preserved
for a sufficiently provisioned renderer; a ready PR requires an actual complete gate and independent
visual review. Do not merge this candidate as though a full gate had passed.

Model: gpt-6.2-astra
