## 1. Summary

Reinforced chair reads as a wide rectangular frame with reinforcement bars, held in two hands.  
Slow, heavy-looking lift and pronounced recoil; base the staging on folding_chair.  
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
| 1 | 0 | 18 | 28 | 65 | -48 | -231 | -208/-254 | 5 | 15 | 0 | 96 | guard | -22/22 | Starting walk pose |
| 9 | 5 | 26 | 40 | 75 | -60 | -192 | -169/-254 | 5 | 15 | 0 | 96 | guard | -22/22 | Alternate game-foot anchor |
| 18 | 3 | 22 | 42 | 75 | -85 | -150 | -169/-173 | 5 | 15 | 0 | 96 | guard | -22/22 | Alternate game-foot anchor |
| 25 | 0 | 27 | 85 | 100 | -106 | -142 | -169/-173 | 5 | 15 | 0 | 96 | guard | -22/22 | Interpolation landmark |
| 35 | -10 | 27 | 130 | 70 | -151 | -150 | -169/-173 | -12 | 28 | 2 | 89 | guard | -22/22 | Interpolation landmark |
| 44 | -18 | 27 | 130 | 70 | -174 | -159 | -169/-173 | -12 | 28 | 3 | 89 | guard | -22/22 | Interpolation landmark |
| 50 | -17 | 27 | 130 | 70 | -172 | -157 | -169/-173 | -12 | 28 | 3 | 89 | guard | -22/22 | Interpolation landmark |
| 54 | -6 | 27 | 130 | 70 | -128 | -144 | -169/-173 | -12 | 28 | 3 | 89 | guard | -22/22 | Anticipation clears silhouette |
| 58 | 12 | 28 | 78 | 85 | -43 | -115 | -169/-92 | -8 | 28 | 5 | 94 | guard | -22/22 | Guard-contact cue; impact flash |
| 62 | 12 | 28 | 78 | 85 | -43 | -115 | -169/-92 | -20 | 28 | 5 | 84 | recoil | -22/22 | Interpolation landmark |
| 65 | 20 | 28 | 78 | 85 | -5 | -100 | -169/-92 | -29 | 28 | 31 | 77 | recoil | 9/22 | Interpolation landmark |
| 70 | 22 | 28 | 78 | 85 | 24 | -96 | -169/-92 | -44 | 28 | 63 | 65 | falling | 9/85 | Interpolation landmark |
| 75 | 18 | 28 | 78 | 85 | 36 | -100 | -169/-92 | -60 | 28 | 93 | 53 | falling | free / free | Interpolation landmark |
| 80 | 12 | 28 | 78 | 85 | 43 | -109 | -169/-92 | -75 | 28 | 120 | 41 | falling | free / free | Interpolation landmark |
| 83 | 8 | 28 | 78 | 85 | 49 | -117 | -169/-92 | -90 | 35 | 137 | 20 | supine-rest | free / mat | Mat impact; back contact |
| 87 | 3 | 18 | 28 | 65 | 54 | -124 | -169/-92 | -90 | 12 | 148 | 16 | supine-rest | free / mat | Mat settle; prop remains detached from blue |
| 92 | 0 | 18 | 28 | 65 | 64 | -128 | -169/-92 | -90 | 12 | 155 | 16 | supine-rest | free / mat | Mat settle; prop remains detached from blue |
| 96 | -2 | 18 | 28 | 65 | 70 | -129 | -169/-92 | -90 | 12 | 157 | 16 | supine-rest | free / mat | Mat settle; prop remains detached from blue |
| 100 | 0 | 18 | 28 | 65 | 73 | -129 | -169/-92 | -90 | 12 | 157 | 16 | supine-rest | free / mat | Mat settle; prop remains detached from blue |
| 111 | 0 | 18 | 28 | 65 | 76 | -129 | -169/-92 | -90 | 12 | 157 | 16 | supine-rest | free / mat | Mat settle; prop remains detached from blue |

## 3. Contacts

- Frame 1: stage centre gap approximately 231 cm (A x=-231, B x=0); A's feet 46 cm apart along X and 30 cm laterally. B begins with ±22 cm X anchors and ±15 cm lateral separation.
- Initial walk and step poses (frames 9, 18): move the named foot anchor while the other stays on its mark; by anticipation use the table's new stage positions. When an anchor shifts later, animate the named game-foot plant rather than sliding both feet. Keep stationary anchors fixed in between.
- Frames 1–111: Both prop hands stay attached to art anchors (1.0), mirroring the holding-arm pose. No prop detachment. A remains standing; recover with both feet supported.
- Before first cue: blue stays in guard with no prop/body contact.
- Frames 58–59: apparent prop/guard cue, flash on 58; no mesh intersection. Blue begins the final reaction.
- Between/after cues: no sustained prop contact; blue's symbolic pose and root shift carry the reaction, red's feet remain planted except for authored step keys.
- B's loss of footing follows the table's recoil and free-foot falling state before mat impact at 83. Shoulder/back contact precedes pelvis, then heels; keep head clear. Retain the last down pose through frame 111.

## 4. Impact

- **Frame 58.** Guard cue and cartoon impact overlay. Flash and sound cue coincide; prop clears immediately afterward.
- **Frame 83.** Mat impact marker. Shoulder/back contact precedes pelvis, then heels; keep head clear.
- **Frame 111.** Red recovered with prop attached; blue remains back-down in the game art.

## 5. The failures that would make it look wrong

1. Prop silhouette obscured: preserve its distinct art outline and anchor in every view.
2. Prop detaches, clips through either wrestler or changes size.
3. Guard cue and blue's reaction are out of sync. Retain contact frame 58 and intervening separation.
4. Feet slide along the mat instead of stepping between fixed support anchors.
5. Blue ends in the wrong orientation or falls rigidly: follow the recoil-to-supine sequence and landing order.
6. Red keeps moving the prop after recovery or blue snaps back to neutral.
