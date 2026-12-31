# Gorilla Press Slam • #437

External Codex (OpenAI GPT-6). Draft move blob `15ac3285b31716a5ef7723b4c3f39b4ecd8223c9`, authored against main `7804e2fa42ceacc82882ce8933d7a8dadd11af6d`. File status, ID, name, category and rules are unchanged.

| Lifter | 2.768 s press | 1.07 s escape | 1.07 s shoulder brace |
| --- | --- | --- | --- |
| Kojiro | [Hit](kojiro-hit.mp4) | [Miss](kojiro-miss.mp4) | [Block](kojiro-blocked.mp4) |
| Tane | [Hit](tane-hit.mp4) | [Miss](tane-miss.mp4) | [Block](tane-blocked.mp4) |

[Impact sheet](impact.jpg) shows Kojiro lifting first, then Tane. Read left to right across each row. Each group includes frames 51–53, the exact impact at 2.235 s, then frames 54–57. The left half of each sample uses the game's fixed match direction. The right half looks back from above the opposite side.

## Reference and motion

[Undertaker and Michaels](https://tenor.com/view/the-undertaker-gorilla-press-slam-shawn-michaels-wwe-wrestlemania-gif-24858609), all 46 frames inspected (zero-based). Frames 0–24 show a supported carry with the legs flexing. After the cut at 25 the lifter lowers and tips his shoulders through 36, the legs follow the release at 37–40, and the upper back meets the mat at 41–42. The Draft retains the existing back-down press variation, not the full turnover in the reference. The [second clip](https://www.youtube.com/watch?v=koycC5TO7Tw) returned a traffic challenge and was not inspected.

The original pickup swung the facing from 239 through 180 to 101 degrees while the roll changed sign. The new 29-key hit turns continuously into a scoop. The legs fold under load, flex at the top, and trail the release. The grip opens at 1.968 s. The defender lands on his back and remains down. The escape goes past the attempted grip. In the block the defender plants and pushes both shoulders before either wrestler leaves the mat. Both failed lifts finish standing.

## Capture and contact

The capture uses the two source-quality GLBs from the base revision, `loadMen`, `Skeleton`, `rosterMeasurements` and the actual `filePlayback` sampler. The diagnostic scene uses game lighting, a floor at zero with the game platform dimensions and lines at the game rope coordinates. It does not include the match UI or a live booking. Each 24 fps clip includes the clamped endpoint. Each cast also has 29 + 6 + 6 exact keys inspected separately from the 68 + 27 + 27 chronological frames.

Both casts stayed inside the centered ring in this scene. Across all sampled skinned vertices, maximum absolute x and z were 1.258 m and 1.655 m, versus rope planes at 2.50 m and 2.07 m. This does not establish clearance in an off-center live match.

At impact the lowest sampled spine_02/spine_03 vertex was about 3 mm below the mat for Tane and 2 mm below for Kojiro. A medium-attacker/small-defender override adjusts the seven landing and recovery keys for the deeper torso. The largest sampled floor intrusion across both casts and all outcomes was under 5 mm.

At 0.945, 1.185, 1.325, 1.465, 1.605, 1.735, 1.835 and 1.935 s, the closest sampled vertices rounded to 1–2 mm between each supporting hand including digits and its target region. Left targets pelvis/thighs and right targets spine_02/spine_03. The skinProximity weight threshold is over 0.55. Excluding fingers, Tane's right hand reaches a 39 mm gap, so some support reads through the fingers. Nearest vertices alone cannot prove full palm contact or rule out intersections.

## Review limits

The reference-only capsule scan reports 33 overlap intervals, concentrated in the scoop. The largest is 9 cm between the lifting left hand and the left thigh around 0.788 s. Check that crowded transition and the draped arm at normal speed and frame by frame. The reference strips are capsule diagrams only.

This is a Draft. No Ready substitution, 390×844 legal player turn, whole-match acceptance, or deployment was attempted. A different model must review the exact PR head before Dot presents it for Josh's decision. Dot retains any promotion, gameplay verification and release.
