## 1. Summary

Trash can lid reads as a circular disc with ribs and center handle, held in one hand.  
Shield-like silhouette and quick wobble-style recoil; distinct from full cylinder.  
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
| 1 | 0 | 18 | 28 | 65 | 0 | -231 | -208/-254 | 5 | 15 | 0 | 96 | guard | -22/22 | Starting walk pose |
| 7 | 3 | 26 | 40 | 75 | -32 | -181 | -158/-254 | 5 | 15 | 0 | 96 | guard | -22/22 | Alternate game-foot anchor |
| 14 | 0 | 22 | 42 | 75 | -74 | -128 | -158/-151 | 5 | 15 | 0 | 96 | guard | -22/22 | Alternate game-foot anchor |
| 20 | -6 | 27 | 75 | 88 | -112 | -120 | -158/-151 | 5 | 15 | 0 | 96 | guard | -22/22 | Interpolation landmark |
| 25 | -12 | 27 | 75 | 88 | -148 | -129 | -158/-151 | 5 | 15 | 0 | 96 | guard | -22/22 | Interpolation landmark |
| 28 | -4 | 27 | 75 | 88 | -98 | -116 | -93/-151 | 5 | 15 | 0 | 96 | guard | -22/22 | Anticipation clears silhouette |
| 31 | 5 | 28 | 78 | 85 | -24 | -88 | -93/-151 | -8 | 28 | 3 | 94 | guard | -22/22 | Guard-contact cue; impact flash |
| 32 | 7 | 28 | 78 | 85 | -16 | -85 | -93/-151 | -11 | 28 | 8 | 91 | recoil | -22/22 | Interpolation landmark |
| 36 | 12 | 28 | 78 | 85 | 12 | -76 | -93/-53 | -25 | 28 | 30 | 81 | recoil | 8/22 | Interpolation landmark |
| 41 | 9 | 28 | 78 | 85 | 33 | -79 | -93/-53 | -41 | 28 | 52 | 68 | recoil | 8/74 | Interpolation landmark |
| 46 | 4 | 28 | 78 | 85 | 42 | -87 | -93/-53 | -58 | 28 | 73 | 55 | falling | free / free | Interpolation landmark |
| 50 | 0 | 18 | 28 | 65 | 48 | -96 | -93/-53 | -71 | 28 | 91 | 44 | falling | free / free | Interpolation landmark |
| 54 | 0 | 18 | 28 | 65 | 54 | -102 | -93/-53 | -90 | 35 | 105 | 20 | supine-rest | free / mat | Mat impact; back contact |
| 57 | 0 | 18 | 28 | 65 | 59 | -106 | -93/-53 | -90 | 12 | 110 | 16 | supine-rest | free / mat | Mat settle; prop remains detached from blue |
| 62 | 0 | 18 | 28 | 65 | 64 | -112 | -93/-135 | -90 | 12 | 115 | 16 | supine-rest | free / mat | Mat settle; prop remains detached from blue |
| 68 | 0 | 18 | 28 | 65 | 69 | -117 | -93/-135 | -90 | 12 | 117 | 16 | supine-rest | free / mat | Mat settle; prop remains detached from blue |
| 77 | 0 | 18 | 28 | 65 | 70 | -118 | -93/-135 | -90 | 12 | 117 | 16 | supine-rest | free / mat | Mat settle; prop remains detached from blue |

## 3. Contacts

- Frame 1: stage centre gap approximately 231 cm (A x=-231, B x=0); A's feet 46 cm apart along X and 30 cm laterally. B begins with ±22 cm X anchors and ±15 cm lateral separation.
- Initial walk and step poses (frames 7, 14): move the named foot anchor while the other stays on its mark; by anticipation use the table's new stage positions. When an anchor shifts later, animate the named game-foot plant rather than sliding both feet. Keep stationary anchors fixed in between.
- Frames 1–77: Visible prop hand stays attached (1.0); free hand remains in game guard. No prop detachment. A remains standing; recover with both feet supported.
- Before first cue: blue stays in guard with no prop/body contact.
- Frames 31–32: apparent prop/guard cue, flash on 31; no mesh intersection. Blue begins the final reaction.
- Between/after cues: no sustained prop contact; blue's symbolic pose and root shift carry the reaction, red's feet remain planted except for authored step keys.
- B's loss of footing follows the table's recoil and free-foot falling state before mat impact at 54. Shoulder/back contact precedes pelvis, then heels; keep head clear. Retain the last down pose through frame 77.

## 4. Impact

- **Frame 31.** Guard cue and cartoon impact overlay. Flash and sound cue coincide; prop clears immediately afterward.
- **Frame 54.** Mat impact marker. Shoulder/back contact precedes pelvis, then heels; keep head clear.
- **Frame 77.** Red recovered with prop attached; blue remains back-down in the game art.

## 5. The failures that would make it look wrong

1. Prop silhouette obscured: preserve its distinct art outline and anchor in every view.
2. Prop detaches, clips through either wrestler or changes size.
3. Guard cue and blue's reaction are out of sync. Retain contact frame 31 and intervening separation.
4. Feet slide along the mat instead of stepping between fixed support anchors.
5. Blue ends in the wrong orientation or falls rigidly: follow the recoil-to-supine sequence and landing order.
6. Red keeps moving the prop after recovery or blue snaps back to neutral.
