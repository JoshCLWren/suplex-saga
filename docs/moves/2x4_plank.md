## 1. Summary

Wooden board reads as a long flat rectangular prop with wood-grain art, held in two hands.  
Wide silhouette and delayed cardboard-like recoil; squared edges distinguish it from a cane.  
A recovers with prop attached while B finishes on his back.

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
- **B torso** — Tilt from upright, positive toward A; −90° supine back-down.
- **B knees** — Shared flexion pose, 0° straight.
- **B stage X** — Root centre in cm, same convention as A.
- **B hips Z** — Approximate authored pelvis-height target in cm above mat.
- **B pose** — Symbolic game-art state for guard/recoil/landing.
- **B feet X** — Approximate left/right stage anchors in cm; named support replaces numbers when no longer standing.
- **Notes** — Animation phase or cue.

| Sheet frame | A tilt | A knees | A shoulder | A elbow | Prop | A stage X | A feet X | B torso | B knees | B stage X | B hips Z | B pose | B feet X | Notes |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- | ---: | ---: | ---: | ---: | --- | --- | --- |
| 1 | 0 | 18 | 28 | 65 | -58 | -231 | -208/-254 | 5 | 15 | 0 | 96 | guard | -22/22 | Starting walk pose |
| 9 | 4 | 26 | 40 | 75 | -74 | -196 | -173/-254 | 5 | 15 | 0 | 96 | guard | -22/22 | Alternate game-foot anchor |
| 17 | 2 | 22 | 42 | 75 | -98 | -157 | -173/-180 | 5 | 15 | 0 | 96 | guard | -22/22 | Alternate game-foot anchor |
| 26 | -6 | 27 | 85 | 100 | -134 | -159 | -173/-180 | 5 | 15 | 0 | 96 | guard | -22/22 | Interpolation landmark |
| 35 | -16 | 27 | 85 | 100 | -173 | -170 | -173/-180 | -12 | 28 | 2 | 89 | guard | -22/22 | Interpolation landmark |
| 39 | -16 | 27 | 85 | 100 | -175 | -170 | -173/-180 | -12 | 28 | 2 | 89 | guard | -22/22 | Interpolation landmark |
| 44 | -8 | 27 | 85 | 100 | -137 | -159 | -173/-180 | -12 | 28 | 2 | 89 | guard | -22/22 | Anticipation clears silhouette |
| 47 | 0 | 27 | 85 | 100 | -78 | -146 | -173/-180 | -12 | 28 | 2 | 89 | guard | -22/22 | Interpolation landmark |
| 50 | 10 | 28 | 78 | 85 | -12 | -128 | -173/-105 | -8 | 28 | 4 | 94 | guard | -22/22 | Guard-contact cue; impact flash |
| 53 | 10 | 28 | 78 | 85 | -12 | -128 | -173/-105 | -16 | 28 | 4 | 88 | recoil | -22/22 | Interpolation landmark |
| 58 | 18 | 28 | 78 | 85 | 17 | -109 | -173/-105 | -28 | 28 | 31 | 78 | recoil | 9/22 | Interpolation landmark |
| 63 | 21 | 28 | 78 | 85 | 37 | -102 | -173/-105 | -41 | 28 | 59 | 68 | recoil | 9/81 | Interpolation landmark |
| 69 | 16 | 28 | 78 | 85 | 47 | -105 | -173/-105 | -56 | 28 | 87 | 56 | falling | free / free | Interpolation landmark |
| 74 | 10 | 28 | 78 | 85 | 51 | -115 | -173/-105 | -69 | 28 | 113 | 46 | falling | free / free | Interpolation landmark |
| 77 | 6 | 28 | 78 | 85 | 54 | -120 | -173/-105 | -76 | 28 | 130 | 40 | falling | free / free | Interpolation landmark |
| 80 | 4 | 28 | 78 | 85 | 55 | -124 | -173/-105 | -90 | 35 | 139 | 20 | supine-rest | free / mat | Mat impact; back contact |
| 84 | 0 | 18 | 28 | 65 | 58 | -129 | -173/-105 | -90 | 12 | 148 | 16 | supine-rest | free / mat | Mat settle; prop remains detached from blue |
| 89 | -2 | 18 | 28 | 65 | 64 | -133 | -173/-105 | -90 | 12 | 154 | 16 | supine-rest | free / mat | Mat settle; prop remains detached from blue |
| 94 | 0 | 18 | 28 | 65 | 69 | -133 | -173/-105 | -90 | 12 | 156 | 16 | supine-rest | free / mat | Mat settle; prop remains detached from blue |
| 106 | 0 | 18 | 28 | 65 | 73 | -133 | -173/-105 | -90 | 12 | 156 | 16 | supine-rest | free / mat | Mat settle; prop remains detached from blue |

## 3. Contacts

- Frame 1: stage centre gap approximately 231 cm (A x=-231, B x=0); A's feet 46 cm apart along X and 30 cm laterally. B begins with ±22 cm X anchors and ±15 cm lateral separation.
- Initial walk and step poses (frames 9, 17): move the named foot anchor while the other stays on its mark; by anticipation use the table's new stage positions. When an anchor shifts later, animate the named game-foot plant rather than sliding both feet. Keep stationary anchors fixed in between.
- Frames 1–106: Both prop hands stay attached to art anchors (1.0), mirroring the holding-arm pose. No prop detachment. A remains standing; recover with both feet supported.
- Before first cue: blue stays in guard with no prop/body contact.
- Frames 50–51: apparent prop/guard cue, flash on 50; no mesh intersection. Blue begins the final reaction.
- Between/after cues: no sustained prop contact; blue's symbolic pose and root shift carry the reaction, red's feet remain planted except for authored step keys.
- B's loss of footing follows the table's recoil and free-foot falling state before mat impact at 80. Shoulder/back contact precedes pelvis, then heels; keep head clear. Retain the last down pose through frame 106.

## 4. Impact

- **Frame 50.** Guard cue and cartoon impact overlay. Flash and sound cue coincide; prop clears immediately afterward.
- **Frame 80.** Mat impact marker. Shoulder/back contact precedes pelvis, then heels; keep head clear.
- **Frame 106.** Red recovered with prop attached; blue remains back-down in the game art.

## 5. The failures that would make it look wrong

1. Prop silhouette obscured: preserve its distinct art outline and anchor in every view.
2. Prop detaches, clips through either wrestler or changes size.
3. Guard cue and blue's reaction are out of sync. Retain contact frame 50 and intervening separation.
4. Feet slide along the mat instead of stepping between fixed support anchors.
5. Blue ends in the wrong orientation or falls rigidly: follow the recoil-to-supine sequence and landing order.
6. Red keeps moving the prop after recovery or blue snaps back to neutral.
