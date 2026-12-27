## 1. Summary

Trash can prop reads as a ribbed cylindrical body with round opening, held in two hands.  
Large comic squash overlay, not a deformed mesh; never enclose or trap blue.  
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
| 8 | 3 | 26 | 40 | 75 | -74 | -185 | -162/-254 | 5 | 15 | 0 | 96 | guard | -22/22 | Alternate game-foot anchor |
| 16 | 0 | 22 | 42 | 75 | -91 | -141 | -162/-164 | 5 | 15 | 0 | 96 | guard | -22/22 | Alternate game-foot anchor |
| 24 | -3 | 27 | 103 | 90 | -116 | -133 | -162/-164 | 5 | 15 | 0 | 96 | guard | -22/22 | Interpolation landmark |
| 32 | -11 | 27 | 103 | 90 | -153 | -142 | -162/-164 | 5 | 15 | 0 | 96 | guard | -22/22 | Interpolation landmark |
| 36 | -13 | 27 | 103 | 90 | -163 | -144 | -162/-164 | 5 | 15 | 0 | 96 | guard | -22/22 | Interpolation landmark |
| 41 | 0 | 27 | 103 | 90 | -103 | -128 | -162/-164 | 5 | 15 | 0 | 96 | guard | -22/22 | Anticipation clears silhouette |
| 44 | 8 | 28 | 78 | 85 | -53 | -109 | -162/-86 | 10 | 28 | 1 | 90 | guard | -22/22 | Guard-contact cue; impact flash |
| 47 | 11 | 28 | 78 | 85 | -42 | -106 | -162/-86 | 35 | 44 | 6 | 76 | folded | -22/22 | Interpolation landmark |
| 51 | 16 | 28 | 78 | 85 | -19 | -102 | -162/-86 | 35 | 44 | 14 | 76 | folded | -22/22 | Interpolation landmark |
| 55 | 9 | 28 | 78 | 85 | -32 | -109 | -162/-86 | 39 | 92 | 19 | 46 | kneeling | knee / free | Blue sinks onto knee support |
| 59 | 4 | 28 | 78 | 85 | -43 | -117 | -162/-86 | 42 | 92 | 22 | 44 | kneeling | knee / free | Blue sinks onto knee support |
| 65 | 6 | 28 | 78 | 85 | -14 | -120 | -162/-86 | 48 | 92 | 19 | 40 | kneeling | knee / free | Blue sinks onto knee support |
| 72 | 0 | 18 | 28 | 65 | 26 | -128 | -162/-86 | 55 | 92 | 16 | 36 | kneeling | knee / free | Blue sinks onto knee support |
| 79 | 0 | 18 | 28 | 65 | 47 | -131 | -162/-86 | 62 | 92 | 19 | 32 | kneeling | knee / free | Blue sinks onto knee support |
| 85 | 0 | 18 | 28 | 65 | 57 | -135 | -162/-86 | 67 | 92 | 10 | 28 | kneeling | knee / free | Blue sinks onto knee support |
| 89 | 0 | 18 | 28 | 65 | 62 | -139 | -162/-86 | 71 | 92 | -5 | 26 | kneeling | knee / free | Blue sinks onto knee support |
| 94 | 0 | 18 | 28 | 65 | 66 | -142 | -162/-86 | 90 | 18 | -17 | 17 | prone-rest | free / mat | Mat impact; front contact |
| 98 | 0 | 18 | 28 | 65 | 69 | -142 | -162/-86 | 90 | 8 | -19 | 16 | prone-rest | free / mat | Mat settle; prop remains detached from blue |
| 102 | 0 | 18 | 28 | 65 | 71 | -142 | -162/-86 | 90 | 8 | -21 | 16 | prone-rest | free / mat | Mat settle; prop remains detached from blue |
| 110 | 0 | 18 | 28 | 65 | 68 | -142 | -162/-86 | 90 | 8 | -21 | 16 | prone-rest | free / mat | Mat settle; prop remains detached from blue |

## 3. Contacts

- Frame 1: stage centre gap approximately 231 cm (A x=-231, B x=0); A's feet 46 cm apart along X and 30 cm laterally. B begins with ±22 cm X anchors and ±15 cm lateral separation.
- Initial walk and step poses (frames 8, 16): move the named foot anchor while the other stays on its mark; by anticipation use the table's new stage positions. When an anchor shifts later, animate the named game-foot plant rather than sliding both feet. Keep stationary anchors fixed in between.
- Frames 1–110: Both prop hands stay attached to art anchors (1.0), mirroring the holding-arm pose. No prop detachment. A remains standing; recover with both feet supported.
- Before first cue: blue stays in guard with no prop/body contact.
- Frames 44–45: apparent prop/guard cue, flash on 44; no mesh intersection. Blue begins the final reaction.
- Between/after cues: no sustained prop contact; blue's symbolic pose and root shift carry the reaction, red's feet remain planted except for authored step keys.
- B's loss of footing follows the table's recoil and kneeling progression before mat impact at 94. Knee support precedes the front landing; forearms, then chest, then pelvis, with feet settling last. Retain the last down pose through frame 110.

## 4. Impact

- **Frame 44.** Guard cue and cartoon impact overlay. Flash and sound cue coincide; prop clears immediately afterward.
- **Frame 94.** Mat impact marker. Knee support precedes the front landing; forearms, then chest, then pelvis, with feet settling last.
- **Frame 110.** Red recovered with prop attached; blue remains face-down in the game art.

## 5. The failures that would make it look wrong

1. Prop silhouette obscured: preserve its distinct art outline and anchor in every view.
2. Prop detaches, clips through either wrestler or changes size.
3. Guard cue and blue's reaction are out of sync. Retain contact frame 44 and intervening separation.
4. Feet slide along the mat instead of stepping between fixed support anchors.
5. Blue ends in the wrong orientation or falls rigidly: follow the kneel-to-prone sequence and landing order.
6. Red keeps moving the prop after recovery or blue snaps back to neutral.
