# Belly to belly v2 — independent Astra artistic review

Reviewer: separate native GPT-6.2 Astra worker, not the builder.

**Score: 8.5/10, ready for duet.** Reviewed the actual final full 65-frame GIF, including consecutive recovery frames 39–52 and clasp 7–17, plus the 18-cell sheet. Cleaner close waist wrap. A rolls progressively (39–44), reaches a recognizable knee-down pose (45–49), rises from planted support (50–55), and settles into guard. No material visible skating or teleport. B's original lift and landing are preserved. The knees are initially partly occluded by A's thigh but remain readable.

Evidence: `docs/evidence/blender/belly_to_belly_v2.gif` (blob baeeec18a2d5ac0e243d8b34a047b8c4676767a5) and `docs/evidence/blender/belly_to_belly_v2_frames.png` (blob b832ff137c3bd3c28aa82eb30985480a9194a922).

## Measured builder receipts

- Recovery sheet 80–120 sampled at two sheet frames per output frame; output frames 45–49 right knee head Z 7.50–8.49 cm, near palm proxy 2.9 cm above mat at frame 44. Pelvis rises to 0.615 m at f51 and 0.775 m at f52, rather than jumping directly upright from the roll. Both feet planted through f52–64, with exactly 0.0 cm sampled ankle/proxy-start displacement. Added strict default planted rules for both feet.
- Belt target lateral offsets ±0.04 m; inward palm directions and fitted posterior offset. Actual hand proxy midpoint distances 8.12–11.53 cm within combined hand proxy radii 11.66 cm throughout f7–19. This is a measured capsule contact, not a claim about exact finger mesh intersection.
- Existing measured overlap cap re-run on full samples after inspecting corrected pose, 48 overlaps restricted to source lockup 100–733 ms.

`tools/blender/check_move.sh belly_to_belly v2` printed **GATE PASS** with 65 frames, zero errors and three warnings (slight lockup overlap and acceleration-pop warnings for A and B). Builder versus replay 0.0000 mm; all 14 baselines equivalent; 33 rules unit tests passed. Main shared Blender source matches the gate source. Review is artistic only, not a native GitHub approval.

Model: gpt-6.2-astra
