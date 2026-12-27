## 1. Summary

Kendo stick reads as a long thin striped silhouette, held in two hands.  
Clean diagonal silhouette, quick anticipation, two distinct contact beats.  
The first beat leaves B standing; the second starts his drop. A recovers with prop attached while B finishes face down.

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
| 1 | 0 | 18 | 28 | 65 | -55 | -231 | -208/-254 | 5 | 15 | 0 | 96 | guard | -22/22 | Starting walk pose |
| 6 | 4 | 26 | 40 | 75 | -76 | -192 | -169/-254 | 5 | 15 | 0 | 96 | guard | -22/22 | Alternate game-foot anchor |
| 13 | 0 | 22 | 42 | 75 | -104 | -154 | -169/-177 | 5 | 15 | 0 | 96 | guard | -22/22 | Alternate game-foot anchor |
| 18 | -10 | 27 | 85 | 100 | -151 | -157 | -169/-177 | 5 | 15 | 0 | 96 | guard | -22/22 | Interpolation landmark |
| 21 | -2 | 27 | 85 | 100 | -91 | -144 | -169/-177 | 5 | 15 | 0 | 96 | guard | -22/22 | Anticipation clears silhouette |
| 23 | 8 | 28 | 78 | 85 | 5 | -124 | -169/-101 | 10 | 28 | 3 | 90 | guard | -22/22 | First guard cue; blue stays standing |
| 25 | 8 | 28 | 78 | 85 | 5 | -124 | -169/-101 | 10 | 28 | 3 | 90 | recoil | -22/22 | Interpolation landmark |
| 29 | 14 | 28 | 78 | 85 | 32 | -115 | -169/-101 | 18 | 28 | 18 | 89 | recoil | -22/22 | Interpolation landmark |
| 32 | 8 | 28 | 78 | 85 | 12 | -120 | -169/-101 | 35 | 44 | 22 | 76 | folded | -22/22 | Interpolation landmark |
| 38 | -4 | 27 | 130 | 70 | -104 | -131 | -169/-101 | 35 | 44 | 23 | 76 | folded | -22/22 | Interpolation landmark |
| 44 | -14 | 27 | 130 | 70 | -163 | -139 | -169/-101 | 35 | 44 | 24 | 76 | folded | -22/22 | Interpolation landmark |
| 48 | -3 | 27 | 130 | 70 | -103 | -128 | -169/-101 | 35 | 44 | 24 | 76 | folded | -22/22 | Anticipation clears silhouette |
| 51 | 14 | 28 | 78 | 85 | 12 | -109 | -169/-101 | 35 | 44 | 24 | 76 | folded | -22/22 | Second guard cue; start final reaction |
| 53 | 14 | 28 | 78 | 85 | 12 | -109 | -169/-101 | 35 | 44 | 24 | 76 | folded | -22/22 | Interpolation landmark |
| 57 | 19 | 28 | 78 | 85 | 45 | -102 | -169/-101 | 35 | 44 | 30 | 76 | folded | -22/22 | Interpolation landmark |
| 62 | 10 | 28 | 78 | 85 | 34 | -113 | -169/-101 | 44 | 92 | 30 | 43 | kneeling | knee / free | Blue sinks onto knee support |
| 67 | 0 | 18 | 28 | 65 | 20 | -128 | -169/-101 | 51 | 92 | 28 | 38 | kneeling | knee / free | Blue sinks onto knee support |
| 73 | -3 | 26 | 40 | 75 | 35 | -142 | -119/-101 | 60 | 92 | 17 | 33 | kneeling | knee / free | Alternate game-foot anchor |
| 77 | 0 | 22 | 42 | 75 | 48 | -155 | -119/-178 | 66 | 92 | -3 | 29 | kneeling | knee / free | Alternate game-foot anchor |
| 81 | 0 | 18 | 28 | 65 | 54 | -159 | -119/-178 | 72 | 92 | -22 | 26 | kneeling | knee / free | Blue sinks onto knee support |
| 84 | 0 | 18 | 28 | 65 | 58 | -159 | -119/-178 | 90 | 18 | -33 | 17 | prone-rest | free / mat | Mat impact; front contact |
| 87 | -2 | 18 | 28 | 65 | 61 | -159 | -119/-178 | 90 | 8 | -37 | 16 | prone-rest | free / mat | Mat settle; prop remains detached from blue |
| 91 | 0 | 18 | 28 | 65 | 64 | -159 | -119/-178 | 90 | 8 | -39 | 16 | prone-rest | free / mat | Mat settle; prop remains detached from blue |
| 100 | 0 | 18 | 28 | 65 | 66 | -159 | -119/-178 | 90 | 8 | -39 | 16 | prone-rest | free / mat | Mat settle; prop remains detached from blue |

## 3. Contacts

- Frame 1: stage centre gap approximately 231 cm (A x=-231, B x=0); A's feet 46 cm apart along X and 30 cm laterally. B begins with ±22 cm X anchors and ±15 cm lateral separation.
- Initial walk and step poses (frames 6, 13): move the named foot anchor while the other stays on its mark; by anticipation use the table's new stage positions. When an anchor shifts later, animate the named game-foot plant rather than sliding both feet. Keep stationary anchors fixed in between.
- Frames 1–100: Both prop hands stay attached to art anchors (1.0), mirroring the holding-arm pose. No prop detachment. A remains standing; recover with both feet supported.
- Before first cue: blue stays in guard with no prop/body contact.
- Frames 23–24: First apparent prop/guard cue, flash on 23; no mesh intersection. Blue remains standing and there is separation before the second cue.
- Frames 51–52: Second apparent prop/guard cue, flash on 51; no mesh intersection. Blue begins the final reaction.
- Between/after cues: no sustained prop contact; blue's symbolic pose and root shift carry the reaction, red's feet remain planted except for authored step keys.
- B's loss of footing follows the table's recoil and kneeling progression before mat impact at 84. Knee support precedes the front landing; forearms, then chest, then pelvis, with feet settling last. Retain the last down pose through frame 100.

## 4. Impact

- **Frame 23.** First cue; blue must stay standing. Flash and sound cue coincide; prop clears immediately afterward.
- **Frame 51.** Second cue; blue starts the final drop. Flash and sound cue coincide; prop clears immediately afterward.
- **Frame 84.** Mat impact marker. Knee support precedes the front landing; forearms, then chest, then pelvis, with feet settling last.
- **Frame 100.** Red recovered with prop attached; blue remains face-down in the game art.

## 5. The failures that would make it look wrong

1. Prop silhouette obscured: preserve its distinct art outline and anchor in every view.
2. Prop detaches, clips through either wrestler or changes size.
3. The two impact markers run together or the first knocks blue down. Retain contact frames 23 and 51 and intervening separation.
4. Feet slide along the mat instead of stepping between fixed support anchors.
5. Blue ends in the wrong orientation or falls rigidly: follow the kneel-to-prone sequence and landing order.
6. Red keeps moving the prop after recovery or blue snaps back to neutral.
