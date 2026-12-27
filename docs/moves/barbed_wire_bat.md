## 1. Summary

Stylized spiral-painted bat reads as a club silhouette with decorative zigzag spiral, held in two hands.  
Longer cartoony pause and star-shaped impact overlay. The spiral is painted decoration only.  
A recovers with prop attached while B finishes face down.

## 2. Master keyframe table

Sheet frames at 60 fps, matching the active `src/data/moves/edits.json` keys (round timing to frames, frame 1 starts the scene). All angles in degrees. A red faces right, B blue left; both approximately 1.85 m tall, side-on camera slightly toward front. This is fictional 16-bit game pose/prop choreography, not real-world mechanics.

- **Sheet frame** — Elapsed animation frame at 60 fps.
- **A tilt** — Signed sprite/torso pose tilt from game's `r` channel.
- **A knees** — Shared knee flexion pose; 0° straight.
- **A shoulder** — Prop-holding arm elevation, 0° down, 90° forward.
- **A elbow** — Prop-holding elbow flexion; 0° straight.
- **Prop** — Sprite prop art angle from the game's signed `w` channel.
- **A stage X** — Root centre on the mat in cm, positive screen right (game x × 185).
- **A feet X** — Approximate lead/rear world ball-of-foot X anchors in cm; start 46 cm apart, lateral stance ±15 cm.
- **B torso** — Tilt from upright, positive toward A; 90° prone face-down.
- **B knees** — Shared flexion pose, 0° straight.
- **B stage X** — Root centre in cm, same convention as A.
- **B hips Z** — Approximate authored pelvis-height target in cm above mat.
- **B pose** — Symbolic game-art state for guard/recoil/landing.
- **B feet X** — Approximate left/right stage anchors in cm; named support replaces numbers when no longer standing.
- **Notes** — Animation phase or cue.

| Sheet frame | A tilt | A knees | A shoulder | A elbow | Prop | A stage X | A feet X | B torso | B knees | B stage X | B hips Z | B pose | B feet X | Notes |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- | ---: | ---: | ---: | ---: | --- | --- | --- |
| 1 | 0 | 18 | 28 | 65 | -60 | -231 | -208/-254 | 5 | 15 | 0 | 96 | guard | -22/22 | Starting walk pose |
| 8 | 3 | 26 | 40 | 75 | -78 | -187 | -164/-254 | 5 | 15 | 0 | 96 | guard | -22/22 | Alternate game-foot anchor |
| 16 | 0 | 27 | 85 | 100 | -125 | -144 | -164/-121 | 5 | 15 | 0 | 96 | guard | -22/22 | Interpolation landmark |
| 27 | -10 | 27 | 85 | 100 | -166 | -155 | -164/-121 | 5 | 15 | 0 | 96 | guard | -22/22 | Interpolation landmark |
| 31 | -14 | 27 | 85 | 100 | -178 | -159 | -164/-121 | 5 | 15 | 0 | 96 | guard | -22/22 | Interpolation landmark |
| 35 | -3 | 27 | 85 | 100 | -108 | -144 | -164/-121 | 5 | 15 | 0 | 96 | guard | -22/22 | Anticipation clears silhouette |
| 39 | 7 | 28 | 78 | 85 | 2 | -124 | -164/-121 | 10 | 28 | 2 | 90 | guard | -22/22 | Guard-contact cue; impact flash |
| 41 | 8 | 28 | 78 | 85 | 5 | -122 | -164/-121 | 11 | 28 | 5 | 90 | recoil | -22/22 | Interpolation landmark |
| 46 | 15 | 28 | 78 | 85 | 24 | -109 | -164/-121 | 14 | 28 | 28 | 90 | recoil | -22/50 | Interpolation landmark |
| 52 | 16 | 28 | 78 | 85 | 39 | -105 | -164/-121 | 35 | 44 | 43 | 76 | folded | -22/50 | Interpolation landmark |
| 60 | 7 | 28 | 78 | 85 | 48 | -115 | -164/-121 | 35 | 44 | 46 | 76 | folded | -22/50 | Interpolation landmark |
| 67 | 0 | 18 | 28 | 65 | 64 | -126 | -164/-121 | 54 | 92 | 43 | 37 | kneeling | knee / free | Blue sinks onto knee support |
| 73 | 0 | 18 | 28 | 65 | 71 | -128 | -164/-121 | 59 | 92 | 44 | 33 | kneeling | knee / free | Blue sinks onto knee support |
| 79 | 0 | 18 | 28 | 65 | 68 | -129 | -164/-121 | 65 | 92 | 35 | 30 | kneeling | knee / free | Blue sinks onto knee support |
| 85 | 0 | 18 | 28 | 65 | 65 | -133 | -164/-121 | 70 | 92 | 19 | 26 | kneeling | knee / free | Blue sinks onto knee support |
| 91 | 0 | 18 | 28 | 65 | 64 | -135 | -164/-121 | 90 | 18 | 5 | 17 | prone-rest | free / mat | Mat impact; front contact |
| 94 | 0 | 18 | 28 | 65 | 66 | -135 | -164/-121 | 90 | 8 | 2 | 16 | prone-rest | free / mat | Mat settle; prop remains detached from blue |
| 98 | 0 | 18 | 28 | 65 | 69 | -135 | -164/-121 | 90 | 8 | 0 | 16 | prone-rest | free / mat | Mat settle; prop remains detached from blue |
| 106 | 0 | 18 | 28 | 65 | 70 | -135 | -164/-121 | 90 | 8 | 0 | 16 | prone-rest | free / mat | Mat settle; prop remains detached from blue |

## 3. Contacts

- Frame 1: stage centre gap approximately 231 cm (A x=-231, B x=0); A's feet 46 cm apart along X and 30 cm laterally. B begins with ±22 cm X anchors and ±15 cm lateral separation.
- Initial walk and step poses (frames 8): move the named foot anchor while the other stays on its mark; by anticipation use the table's new stage positions. When an anchor shifts later, animate the named game-foot plant rather than sliding both feet. Keep stationary anchors fixed in between.
- Frames 1–106: Both prop hands stay attached to art anchors (1.0), mirroring the holding-arm pose. No prop detachment. A remains standing; recover with both feet supported.
- Before first cue: blue stays in guard with no prop/body contact.
- Frames 39–40: apparent prop/guard cue, flash on 39; no mesh intersection. Blue begins the final reaction.
- Between/after cues: no sustained prop contact; blue's symbolic pose and root shift carry the reaction, red's feet remain planted except for authored step keys.
- B's loss of footing follows the table's recoil and kneeling progression before mat impact at 91. Knee support precedes the front landing; forearms, then chest, then pelvis, with feet settling last. Retain the last down pose through frame 106.

## 4. Impact

- **Frame 39.** Guard cue and cartoon impact overlay. Flash and sound cue coincide; prop clears immediately afterward.
- **Frame 91.** Mat impact marker. Knee support precedes the front landing; forearms, then chest, then pelvis, with feet settling last.
- **Frame 106.** Red recovered with prop attached; blue remains face-down in the game art.

## 5. The failures that would make it look wrong

1. Prop silhouette obscured: preserve its distinct art outline and anchor in every view.
2. Prop detaches, clips through either wrestler or changes size.
3. Guard cue and blue's reaction are out of sync. Retain contact frame 39 and intervening separation.
4. Feet slide along the mat instead of stepping between fixed support anchors.
5. Blue ends in the wrong orientation or falls rigidly: follow the kneel-to-prone sequence and landing order.
6. Red keeps moving the prop after recovery or blue snaps back to neutral.
