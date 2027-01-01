# Gorilla Press Slam • #437

External Codex (OpenAI GPT-6). Draft move blob `52528dfa4abee733c1365f74d35a7d77baf62af8`, authored against main `7804e2fa42ceacc82882ce8933d7a8dadd11af6d`. File status, ID, name, category and rules are unchanged.

| Lifter | 2.768 s press | 1.07 s escape | 1.07 s shoulder brace |
| --- | --- | --- | --- |
| Kojiro | [GIF](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/anvil_press_slam-437/kojiro-hit.gif) · [MP4](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/anvil_press_slam-437/kojiro-hit.mp4) | [GIF](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/anvil_press_slam-437/kojiro-miss.gif) · [MP4](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/anvil_press_slam-437/kojiro-miss.mp4) | [GIF](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/anvil_press_slam-437/kojiro-blocked.gif) · [MP4](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/anvil_press_slam-437/kojiro-blocked.mp4) |
| Tane | [GIF](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/anvil_press_slam-437/tane-hit.gif) · [MP4](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/anvil_press_slam-437/tane-hit.mp4) | [GIF](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/anvil_press_slam-437/tane-miss.gif) · [MP4](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/anvil_press_slam-437/tane-miss.mp4) | [GIF](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/anvil_press_slam-437/tane-blocked.gif) · [MP4](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/anvil_press_slam-437/tane-blocked.mp4) |

[Impact sheet](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/anvil_press_slam-437/impact.jpg) shows Kojiro lifting first, then Tane. Read left to right across each row. Each group includes frames 51–53, the exact impact at 2.235 s, then frames 54–57. The left half of each sample uses the game's fixed match direction. The right half looks back from above the opposite side.

## Reference and motion

[Undertaker and Michaels](https://tenor.com/view/the-undertaker-gorilla-press-slam-shawn-michaels-wwe-wrestlemania-gif-24858609), all 46 frames inspected (zero-based). Frames 0–24 show a supported carry with the legs flexing. After the cut at 25 the lifter lowers and tips his shoulders through 36, the legs follow the release at 37–40, and the upper back meets the mat at 41–42. The Draft retains the existing back-down press variation, not the full turnover in the reference. The [second clip](https://www.youtube.com/watch?v=koycC5TO7Tw) returned a traffic challenge and was not inspected.

The original pickup swung the facing from 239 through 180 to 101 degrees while the roll changed sign. The new 29-key hit turns continuously into a scoop. The legs fold under load, flex at the top, and trail the release. The grip opens at 1.968 s. The defender lands on his back and remains down. The escape goes past the attempted grip. In the block the defender plants and pushes both shoulders before either wrestler leaves the mat. Both failed lifts finish standing.

## Palm support revision for #811

[Support sheet](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/anvil_press_slam-437/support.jpg) shows Tane lifting in the first two rows and Kojiro in the last two. Read across at 1.185, 1.465, 1.835 and 1.935 seconds. The right hand reaches toward the shoulder blades from a lower-back landmark offset 19.5 cm toward the head. Both elbows come back, the fingers curl and the load settles 5.2 cm lower at the top. The rig permits palm rotation about the hand axis but has no independent wrist extension control. No change to model scale, release, impact, recovery, miss or block.

Closest sampled distances in millimetres, excluding fingers. Each pair lists left hand to pelvis/thighs and right hand to spine_02/spine_03. The game meshes were posed with filePlayback. The skinProximity selection uses combined bone weight above 0.55.

| Lifter | 1.185 | 1.325 | 1.465 | 1.605 | 1.735 | 1.835 | 1.935 |
|---|---|---|---|---|---|---|---|
| Tane | 6.3 / 1.1 | 2.3 / 1.1 | 2.0 / 1.0 | 1.8 / 2.1 | 1.2 / 1.5 | 3.0 / 2.2 | 3.4 / 1.4 |
| Kojiro | 13.2 / 0.7 | 3.8 / 1.2 | 4.1 / 1.0 | 2.9 / 1.4 | 2.6 / 1.6 | 1.9 / 2.4 | 1.4 / 2.1 |

The previous Tane right-hand gap reached 39 mm. Please check the curled fingers beneath the back and the brief left-hand clearance as Kojiro lifts into the hold. Unsigned nearest vertices cannot establish pressure or rule out penetration.

## Capture and limits

Full-source starter GLBs, loadMen, rosterMeasurements and game filePlayback. The left view uses the game direction. The opposite camera is elevated. Both use a fixed diagnostic floor at zero without UI, ropes or a live booking. The clips sample 24 fps through the clamped endpoint (68/27/27 frames per cast). GIF timing rounds to centiseconds. Named keys were sampled separately.

The reference-only capsule scan reports 35 intervals including a 9 cm right-hand/chest warning under load and a crowded left-hand/thigh pickup at 0.788 s. Review these in motion. The original release and landing keys are untouched. No live phone turn, visual acceptance, promotion, merge or deployment.
