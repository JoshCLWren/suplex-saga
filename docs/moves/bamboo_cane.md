## 1. Summary

Bamboo cane reads as a light tan segmented line, held in one hand.  
Nimble short animation beat and quick reset; keep free hand in guard.  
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
| 1 | 0 | 18 | 28 | 65 | -60 | -231 | -208/-254 | 5 | 15 | 0 | 96 | guard | -22/22 | Starting walk pose |
| 7 | 3 | 26 | 40 | 75 | -79 | -191 | -168/-254 | 5 | 15 | 0 | 96 | guard | -22/22 | Alternate game-foot anchor |
| 14 | -6 | 27 | 75 | 88 | -129 | -155 | -168/-132 | 5 | 15 | 0 | 96 | guard | -22/22 | Interpolation landmark |
| 17 | -10 | 27 | 75 | 88 | -158 | -159 | -168/-132 | 5 | 15 | 0 | 96 | guard | -22/22 | Interpolation landmark |
| 20 | 0 | 27 | 75 | 88 | -89 | -146 | -168/-132 | 5 | 15 | 0 | 96 | guard | -22/22 | Anticipation clears silhouette |
| 22 | 6 | 28 | 78 | 85 | -12 | -128 | -168/-132 | 10 | 28 | 2 | 90 | guard | -22/22 | First guard cue; blue stays standing |
| 23 | 6 | 28 | 78 | 85 | -12 | -128 | -168/-132 | 10 | 28 | 2 | 90 | recoil | -22/22 | Interpolation landmark |
| 27 | 12 | 28 | 78 | 85 | 23 | -118 | -168/-132 | 10 | 28 | 18 | 90 | recoil | -22/22 | Interpolation landmark |
| 31 | 4 | 28 | 78 | 85 | -9 | -124 | -168/-132 | 10 | 28 | 25 | 90 | recoil | -22/47 | Interpolation landmark |
| 37 | -8 | 27 | 75 | 88 | -133 | -129 | -168/-132 | 10 | 28 | 28 | 90 | recoil | -22/47 | Interpolation landmark |
| 41 | -12 | 27 | 75 | 88 | -166 | -133 | -168/-132 | 18 | 28 | 28 | 89 | recoil | -22/47 | Interpolation landmark |
| 43 | 0 | 27 | 75 | 88 | -80 | -117 | -168/-132 | 18 | 28 | 28 | 89 | recoil | -22/47 | Anticipation clears silhouette |
| 46 | 10 | 28 | 78 | 85 | 10 | -98 | -75/-132 | 10 | 28 | 30 | 90 | recoil | -22/47 | Second guard cue; start final reaction |
| 47 | 10 | 28 | 78 | 85 | 10 | -98 | -75/-132 | 11 | 28 | 30 | 90 | recoil | -22/47 | Interpolation landmark |
| 52 | 16 | 28 | 78 | 85 | 44 | -89 | -75/-132 | 18 | 28 | 41 | 89 | recoil | -22/47 | Interpolation landmark |
| 57 | 8 | 28 | 78 | 85 | 18 | -100 | -75/-132 | 35 | 44 | 45 | 76 | folded | -22/47 | Interpolation landmark |
| 62 | 0 | 18 | 28 | 65 | 4 | -115 | -75/-132 | 35 | 44 | 46 | 76 | folded | -22/47 | Interpolation landmark |
| 68 | 0 | 18 | 28 | 65 | 24 | -120 | -75/-132 | 54 | 92 | 44 | 37 | kneeling | knee / free | Blue sinks onto knee support |
| 73 | 0 | 18 | 28 | 65 | 39 | -124 | -75/-132 | 60 | 92 | 37 | 33 | kneeling | knee / free | Blue sinks onto knee support |
| 79 | -2 | 26 | 40 | 75 | 49 | -139 | -116/-132 | 68 | 92 | 19 | 28 | kneeling | knee / free | Alternate game-foot anchor |
| 83 | 0 | 18 | 28 | 65 | 55 | -148 | -116/-132 | 72 | 92 | -1 | 25 | kneeling | knee / free | Blue sinks onto knee support |
| 86 | 0 | 18 | 28 | 65 | 58 | -148 | -116/-132 | 90 | 18 | -17 | 17 | prone-rest | free / mat | Mat impact; front contact |
| 90 | 0 | 18 | 28 | 65 | 62 | -148 | -116/-132 | 90 | 8 | -21 | 16 | prone-rest | free / mat | Mat settle; prop remains detached from blue |
| 94 | 0 | 18 | 28 | 65 | 65 | -148 | -116/-132 | 90 | 8 | -23 | 16 | prone-rest | free / mat | Mat settle; prop remains detached from blue |
| 103 | 0 | 18 | 28 | 65 | 68 | -148 | -116/-132 | 90 | 8 | -23 | 16 | prone-rest | free / mat | Mat settle; prop remains detached from blue |

## 3. Contacts

- Frame 1: stage centre gap approximately 231 cm (A x=-231, B x=0); A's feet 46 cm apart along X and 30 cm laterally. B begins with ±22 cm X anchors and ±15 cm lateral separation.
- Initial walk and step poses (frames 7): move the named foot anchor while the other stays on its mark; by anticipation use the table's new stage positions. When an anchor shifts later, animate the named game-foot plant rather than sliding both feet. Keep stationary anchors fixed in between.
- Frames 1–103: Visible prop hand stays attached (1.0); free hand remains in game guard. No prop detachment. A remains standing; recover with both feet supported.
- Before first cue: blue stays in guard with no prop/body contact.
- Frames 22–23: First apparent prop/guard cue, flash on 22; no mesh intersection. Blue remains standing and there is separation before the second cue.
- Frames 46–47: Second apparent prop/guard cue, flash on 46; no mesh intersection. Blue begins the final reaction.
- Between/after cues: no sustained prop contact; blue's symbolic pose and root shift carry the reaction, red's feet remain planted except for authored step keys.
- B's loss of footing follows the table's recoil and kneeling progression before mat impact at 86. Knee support precedes the front landing; forearms, then chest, then pelvis, with feet settling last. Retain the last down pose through frame 103.

## 4. Impact

- **Frame 22.** First cue; blue must stay standing. Flash and sound cue coincide; prop clears immediately afterward.
- **Frame 46.** Second cue; blue starts the final drop. Flash and sound cue coincide; prop clears immediately afterward.
- **Frame 86.** Mat impact marker. Knee support precedes the front landing; forearms, then chest, then pelvis, with feet settling last.
- **Frame 103.** Red recovered with prop attached; blue remains face-down in the game art.

## 5. The failures that would make it look wrong

1. Prop silhouette obscured: preserve its distinct art outline and anchor in every view.
2. Prop detaches, clips through either wrestler or changes size.
3. The two impact markers run together or the first knocks blue down. Retain contact frames 22 and 46 and intervening separation.
4. Feet slide along the mat instead of stepping between fixed support anchors.
5. Blue ends in the wrong orientation or falls rigidly: follow the kneel-to-prone sequence and landing order.
6. Red keeps moving the prop after recovery or blue snaps back to neutral.
