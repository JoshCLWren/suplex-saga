## 1. Summary

Oversized cartoon hammer reads as a blocky head on long shaft, held in two hands.  
Long lift, big pause, exaggerated recoil; foam-style silhouette rather than real tool behavior.  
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
| 1 | 0 | 18 | 28 | 65 | -60 | -231 | -208/-254 | 5 | 15 | 0 | 96 | guard | -22/22 | Starting walk pose |
| 9 | 3 | 26 | 40 | 75 | -68 | -191 | -168/-254 | 5 | 15 | 0 | 96 | guard | -22/22 | Alternate game-foot anchor |
| 18 | 0 | 22 | 42 | 75 | -85 | -150 | -168/-173 | 5 | 15 | 0 | 96 | guard | -22/22 | Alternate game-foot anchor |
| 27 | -4 | 32 | 145 | 82 | -113 | -146 | -168/-173 | 5 | 15 | 0 | 96 | guard | -22/22 | Interpolation landmark |
| 38 | -12 | 32 | 145 | 82 | -156 | -157 | -168/-173 | 5 | 15 | 0 | 96 | guard | -22/22 | Interpolation landmark |
| 44 | -15 | 32 | 145 | 82 | -170 | -160 | -168/-173 | 5 | 15 | 0 | 96 | guard | -22/22 | Interpolation landmark |
| 48 | -11 | 32 | 145 | 82 | -155 | -157 | -168/-173 | 5 | 15 | 0 | 96 | guard | -22/22 | Interpolation landmark |
| 53 | 0 | 32 | 145 | 82 | -91 | -141 | -168/-173 | 5 | 15 | 0 | 96 | guard | -22/22 | Anticipation clears silhouette |
| 57 | 9 | 28 | 78 | 85 | -29 | -120 | -168/-97 | -8 | 28 | 3 | 94 | guard | -22/22 | Guard-contact cue; impact flash |
| 60 | 10 | 28 | 78 | 85 | -25 | -119 | -168/-97 | -17 | 28 | 5 | 87 | recoil | -22/22 | Interpolation landmark |
| 65 | 17 | 28 | 78 | 85 | -4 | -107 | -168/-97 | -31 | 28 | 27 | 76 | recoil | 5/22 | Interpolation landmark |
| 70 | 19 | 28 | 78 | 85 | 17 | -104 | -168/-97 | -46 | 28 | 54 | 64 | falling | 5/76 | Interpolation landmark |
| 75 | 18 | 28 | 78 | 85 | 29 | -105 | -168/-97 | -61 | 28 | 77 | 52 | falling | free / free | Interpolation landmark |
| 79 | 14 | 28 | 78 | 85 | 35 | -108 | -168/-97 | -72 | 28 | 95 | 43 | falling | free / free | Interpolation landmark |
| 83 | 10 | 28 | 78 | 85 | 39 | -113 | -168/-97 | -90 | 35 | 109 | 20 | supine-rest | free / mat | Mat impact; back contact |
| 86 | 6 | 28 | 78 | 85 | 43 | -117 | -168/-97 | -90 | 12 | 117 | 16 | supine-rest | free / mat | Mat settle; prop remains detached from blue |
| 92 | 0 | 18 | 28 | 65 | 51 | -126 | -168/-97 | -90 | 12 | 123 | 16 | supine-rest | free / mat | Mat settle; prop remains detached from blue |
| 95 | 0 | 18 | 28 | 65 | 57 | -129 | -168/-97 | -90 | 12 | 125 | 16 | supine-rest | free / mat | Mat settle; prop remains detached from blue |
| 99 | 0 | 18 | 28 | 65 | 62 | -131 | -168/-97 | -90 | 12 | 126 | 16 | supine-rest | free / mat | Mat settle; prop remains detached from blue |
| 110 | 0 | 18 | 28 | 65 | 65 | -133 | -168/-97 | -90 | 12 | 126 | 16 | supine-rest | free / mat | Mat settle; prop remains detached from blue |

## 3. Contacts

- Frame 1: stage centre gap approximately 231 cm (A x=-231, B x=0); A's feet 46 cm apart along X and 30 cm laterally. B begins with ±22 cm X anchors and ±15 cm lateral separation.
- Initial walk and step poses (frames 9, 18): move the named foot anchor while the other stays on its mark; by anticipation use the table's new stage positions. When an anchor shifts later, animate the named game-foot plant rather than sliding both feet. Keep stationary anchors fixed in between.
- Frames 1–110: Both prop hands stay attached to art anchors (1.0), mirroring the holding-arm pose. No prop detachment. A remains standing; recover with both feet supported.
- Before first cue: blue stays in guard with no prop/body contact.
- Frames 57–58: apparent prop/guard cue, flash on 57; no mesh intersection. Blue begins the final reaction.
- Between/after cues: no sustained prop contact; blue's symbolic pose and root shift carry the reaction, red's feet remain planted except for authored step keys.
- B's loss of footing follows the table's recoil and free-foot falling state before mat impact at 83. Shoulder/back contact precedes pelvis, then heels; keep head clear. Retain the last down pose through frame 110.

## 4. Impact

- **Frame 57.** Guard cue and cartoon impact overlay. Flash and sound cue coincide; prop clears immediately afterward.
- **Frame 83.** Mat impact marker. Shoulder/back contact precedes pelvis, then heels; keep head clear.
- **Frame 110.** Red recovered with prop attached; blue remains back-down in the game art.

## 5. The failures that would make it look wrong

1. Prop silhouette obscured: preserve its distinct art outline and anchor in every view.
2. Prop detaches, clips through either wrestler or changes size.
3. Guard cue and blue's reaction are out of sync. Retain contact frame 57 and intervening separation.
4. Feet slide along the mat instead of stepping between fixed support anchors.
5. Blue ends in the wrong orientation or falls rigidly: follow the recoil-to-supine sequence and landing order.
6. Red keeps moving the prop after recovery or blue snaps back to neutral.
