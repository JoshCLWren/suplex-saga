## 1. Summary

Pipe prop reads as a short rounded gray cylinder, held in one hand.  
Compact animation beat and abrupt cartoony recoil; avoid confusing it with the long sticks.  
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
| 1 | 0 | 18 | 28 | 65 | -50 | -231 | -208/-254 | 5 | 15 | 0 | 96 | guard | -22/22 | Starting walk pose |
| 8 | 4 | 26 | 40 | 75 | -73 | -189 | -166/-254 | 5 | 15 | 0 | 96 | guard | -22/22 | Alternate game-foot anchor |
| 16 | 2 | 22 | 42 | 75 | -105 | -139 | -166/-162 | 5 | 15 | 0 | 96 | guard | -22/22 | Alternate game-foot anchor |
| 23 | -8 | 27 | 75 | 88 | -148 | -144 | -166/-162 | 5 | 15 | 0 | 96 | guard | -22/22 | Interpolation landmark |
| 31 | -16 | 27 | 75 | 88 | -176 | -154 | -166/-162 | 5 | 15 | 0 | 96 | guard | -22/22 | Interpolation landmark |
| 34 | -8 | 27 | 75 | 88 | -139 | -144 | -166/-162 | 5 | 15 | 0 | 96 | guard | -22/22 | Interpolation landmark |
| 37 | 0 | 27 | 75 | 88 | -77 | -128 | -166/-162 | 5 | 15 | 0 | 96 | guard | -22/22 | Anticipation clears silhouette |
| 40 | 8 | 28 | 78 | 85 | 4 | -107 | -84/-162 | 10 | 28 | 3 | 90 | guard | -22/22 | Guard-contact cue; impact flash |
| 42 | 8 | 28 | 78 | 85 | 4 | -107 | -84/-162 | 11 | 28 | 3 | 90 | recoil | -22/22 | Interpolation landmark |
| 46 | 16 | 28 | 78 | 85 | 20 | -94 | -84/-162 | 18 | 28 | 19 | 89 | recoil | -22/22 | Interpolation landmark |
| 51 | 19 | 28 | 78 | 85 | 36 | -91 | -84/-162 | 35 | 44 | 31 | 76 | folded | -22/22 | Interpolation landmark |
| 58 | 12 | 28 | 78 | 85 | 43 | -100 | -84/-162 | 35 | 44 | 35 | 76 | folded | -22/22 | Interpolation landmark |
| 65 | 4 | 18 | 28 | 65 | 52 | -115 | -84/-162 | 35 | 44 | 35 | 76 | folded | -22/22 | Interpolation landmark |
| 70 | 0 | 18 | 28 | 65 | 61 | -122 | -84/-162 | 55 | 92 | 33 | 36 | kneeling | knee / free | Blue sinks onto knee support |
| 74 | 0 | 18 | 28 | 65 | 65 | -124 | -84/-162 | 59 | 92 | 31 | 34 | kneeling | knee / free | Blue sinks onto knee support |
| 80 | 0 | 18 | 28 | 65 | 68 | -128 | -84/-162 | 64 | 92 | 26 | 30 | kneeling | knee / free | Blue sinks onto knee support |
| 86 | -2 | 26 | 40 | 75 | 64 | -141 | -118/-162 | 70 | 92 | 10 | 27 | kneeling | knee / free | Alternate game-foot anchor |
| 90 | 0 | 22 | 42 | 75 | 61 | -154 | -118/-177 | 73 | 92 | -10 | 25 | kneeling | knee / free | Alternate game-foot anchor |
| 93 | 0 | 18 | 28 | 65 | 62 | -159 | -118/-177 | 90 | 18 | -28 | 17 | prone-rest | free / mat | Mat impact; front contact |
| 97 | -2 | 18 | 28 | 65 | 66 | -159 | -118/-177 | 90 | 8 | -32 | 16 | prone-rest | free / mat | Mat settle; prop remains detached from blue |
| 101 | 0 | 18 | 28 | 65 | 70 | -159 | -118/-177 | 90 | 8 | -35 | 16 | prone-rest | free / mat | Mat settle; prop remains detached from blue |
| 111 | 0 | 18 | 28 | 65 | 74 | -159 | -118/-177 | 90 | 8 | -35 | 16 | prone-rest | free / mat | Mat settle; prop remains detached from blue |

## 3. Contacts

- Frame 1: stage centre gap approximately 231 cm (A x=-231, B x=0); A's feet 46 cm apart along X and 30 cm laterally. B begins with ±22 cm X anchors and ±15 cm lateral separation.
- Initial walk and step poses (frames 8, 16): move the named foot anchor while the other stays on its mark; by anticipation use the table's new stage positions. When an anchor shifts later, animate the named game-foot plant rather than sliding both feet. Keep stationary anchors fixed in between.
- Frames 1–111: Visible prop hand stays attached (1.0); free hand remains in game guard. No prop detachment. A remains standing; recover with both feet supported.
- Before first cue: blue stays in guard with no prop/body contact.
- Frames 40–41: apparent prop/guard cue, flash on 40; no mesh intersection. Blue begins the final reaction.
- Between/after cues: no sustained prop contact; blue's symbolic pose and root shift carry the reaction, red's feet remain planted except for authored step keys.
- B's loss of footing follows the table's recoil and kneeling progression before mat impact at 93. Knee support precedes the front landing; forearms, then chest, then pelvis, with feet settling last. Retain the last down pose through frame 111.

## 4. Impact

- **Frame 40.** Guard cue and cartoon impact overlay. Flash and sound cue coincide; prop clears immediately afterward.
- **Frame 93.** Mat impact marker. Knee support precedes the front landing; forearms, then chest, then pelvis, with feet settling last.
- **Frame 111.** Red recovered with prop attached; blue remains face-down in the game art.

## 5. The failures that would make it look wrong

1. Prop silhouette obscured: preserve its distinct art outline and anchor in every view.
2. Prop detaches, clips through either wrestler or changes size.
3. Guard cue and blue's reaction are out of sync. Retain contact frame 40 and intervening separation.
4. Feet slide along the mat instead of stepping between fixed support anchors.
5. Blue ends in the wrong orientation or falls rigidly: follow the kneel-to-prone sequence and landing order.
6. Red keeps moving the prop after recovery or blue snaps back to neutral.
