# Sit-Out Tombstone Slam v4 — receiver release transition

Duet confirmed all four v3 arm fixes and requested only the remaining one-frame receiver elbow flick. The measured 54 → 76 → 46 cm sequence in their review corresponds to actual zero-based pose frames 38–40 (sheet 77/79/81). Only the middle physical sample, f39 / sheet79, needed correction.

- Actual Blender elbow joint spans: **53.955 → 49.979 → 45.814 cm** (middle was 75.7 cm). Only B's two arm/hand channels at sheet79 vary; the evaluated bone dump confirms that only B's arm/finger bones at f39 changed. All other bones in every frame, including B's fixed post-impact spine trajectory, are identical.
- Actual raw renders: 75/76 frames pixel-identical to v3 in each view; only f039 changes. Both camera bounds unchanged, no cropping. The independent visual reviewer inspected all 152 frames and scored **8.5/10**, confirming smooth closure and no regression in grasp, landing, arm settling, crop, or slide.
- Whole-motion evaluated skinned-mesh three-ray inside/nearest-depth audit exactly matches v3 at every frame including f39. No additional penetration introduced; the existing v3 residuals remain documented, not hidden. Strict rules unchanged. B rapid-pose-warning frames reduced from 17 to 15.
- Literal `check_move.sh titan_pile_slam v4`: exit 0, GATE PASS. 76 frames, strict validator 0 errors/3 warnings. Builder/replay equivalent 0.0000 mm; all 19 pose baselines equivalent; 33 rule tests passed. Changed only this move's baseline. Blender 5.3.0 on a copy of the rig; main tested e892cacd, synced 4615002a (only independent preview-build tool/docs, package and example evidence changed in between).
- [Primary GIF](../../evidence/blender/titan_pile_slam_v4.gif), [primary frame sheet](../../evidence/blender/titan_pile_slam_v4_frames.png), [front GIF](../../evidence/blender/titan_pile_slam_v4_front.gif), [front frame sheet](../../evidence/blender/titan_pile_slam_v4_front_frames.png), [before/after transition detail](../../evidence/blender/titan_pile_slam_v4_transition.png). The default 18-frame sheet does not sample f39; use the dedicated transition panel for this defect. Gated primary GIF matches independent preview, SHA256 0c92bd9810bf8937447ab88c289083d6f1a6cc22e5737378295f0fec4fc3389a. GIFs/PNGs are review evidence only.

Independent artistic review is separate from Duet's formal source review.

Model: gpt-6.2-astra
