# Darius Mistry, real OpenGame referee (issue 608)

## Source and implementation

Josh selected [Darius Mistry](https://opengame.io/gcd/darius-mistry). The official model-only
GLB `darius-mistry.eba468144236237d.glb` was downloaded intact from OpenGame. The reviewed
`tools/roster/preserve.py` adapter changes joint names and the whole-scene facing only:

- Original SHA-256 `eba468144236237d387bcdff7b79f10403541412b987dd2d7517641bf2e5dc1e` (4,799,488 bytes).
- Game-use GLB `darius-mistry.8996d1cb.glb` (4,798,912 bytes), SHA-256
  `8996d1cb2df0089166175cad3c1ec6ab0c28cd81fedfc1b472a0f15513259482`.
- Original binary payload, 167,281 vertices, 52 skin joints, Draco compression, three embedded
  4096²/4096²/2048² WebP textures and native PBR material preserved. No decimation, texture
  downscaling, clothing repaint or substitute character. The source is licensed for game use
  (see LICENSES.txt), not a standalone asset library.

All eight existing referee gesture IDs are rendered using the actual game Poser and lighting
from this model, at twice resolution then lossless 384×384 cells. The actual game uses the
resulting full-size 1536×768 PNG `darius-mistry.8996d1cb.referee-c0b470c8.png` (319,101 bytes).
No old painted referee fallback. The cache avoids loading a third full GLB or third WebGL
renderer during a match. It loads only when a battle is booked, and is reused on rematches.
An unavailable or incomplete atlas does not start a ring bout; the player returns to booking
and can retry. The original GLB is retained for real model edits and future 3D scene work.

These are native-3D **pose projections**, as used for the fighters' support poses in the existing
hybrid stage, not continuously interpolated live referee mesh animation. All established
referee placement, hand-up and slap timing, count, finish, and rule behavior is unchanged.
The lower hand reaches down toward the mat in the inspected image (wrist target about 22 cm
above the model floor; not a calibrated palm/mat collision). The player sees an actual native
model-derived official in the existing stage rather than the old illustrated sprite. The standing
silhouette measures 288 pixels; every cell has nontransparent content and clear margins,
including the raised hand. The ring, camera system and managers are separate work.

Regenerate locally from the game-use GLB:

```sh
node tools/roster/referee.mjs
# or CHROME_BIN=/path/to/chromium node tools/roster/referee.mjs
```

A new output is written with its PNG content hash. Inspect all eight frames and update the
asset manifest and standing pixel calibration only if the output changes. No legacy fallback
or photography/painting asset is part of the render.

## Actual browser proof

At 390×844 emulated mobile Chromium with software acceleration, used the ordinary UI to start
Kojiro vs Tane with the exact two source-quality fighters. Both native GLBs and support atlases
loaded, along with Darius's 319 KB atlas; first player menu reached in 4.722 s. No missing
resource or page errors, no Darius GLB or old referee sprite requested by the browser.

This is a bounded visual **pin fixture**, not a full natural career-play proof. At the player
menu the test set the existing defender down and tired, then pressed the actual visible PIN
button, leaving game rules, timing, renderer, camera and result logic unchanged. All three
actual source-model-derived characters are visible in the screenshots:

- [Standing official](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/darius-referee-standing.png)
- [Hand raised during actual count](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/darius-referee-count-up.png)
- [Hand lowered, third count](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/darius-referee-count-slap.png)

The observed referee frame sequence was `3, 4, 3, 4, 3, 4, 7` (hand up/down for three counts,
then winner's raised arm). The actual match reported victory for Kojiro. The full sprite rectangle
extends slightly beyond the camera because of transparent margins, but the actual referee's
whole silhouette and both wrestlers are visible. No physical phone GPU, broader visual
approval, 3D manager, whole ring change, or new match mechanics are claimed.

34 focused tests passed (referee asset/hash/format, eight distinct gesture IDs, lazy loader,
missing/incomplete retries, source-quality model loading, finish and match rules, repeat-battle
ownership). Typecheck, targeted lint, formatting, file-size and browser build passed.
