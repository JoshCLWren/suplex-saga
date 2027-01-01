# Grounded match idle (#903)

Ordinary gym singles use the same source-quality models and fixed projection scale. The existing upright guard gains small
spine/shoulder, head and asymmetrical hand motion at each fighter's own phase. Low condition gets a faster breath and a slightly
lower guard; it no longer freezes in the low-stamina droop. Feet, hip/root anchor and yaw stay unchanged. Reduced motion holds a
single appropriate pose. No changes to pose files, match results, downed/rest/recovery, referee behavior or source models.

## Actual browser comparison

Real Kojiro Sakamoto vs Preecha Rattanakul from New Game, first eligible career booking, and the bell at 390 × 844 Chromium:
[before ready](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/match-idle-903/before-ready.webp), [after ready](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/match-idle-903/after-ready.webp), [before tired](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/match-idle-903/before-tired.webp),
[after tired](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/match-idle-903/after-tired.webp). See [Tane vs Haoran](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/match-idle-903/tane-haoran-tired.webp) and the [browser receipt](browser.json).

- Before: the tired pose (frame 6) stayed stuck. After: upright Kojiro showed five guard and three tired frame IDs, with unchanging
  position, facing and scale. Reduced motion kept only tired frame 6. Preecha was initially turned away and the idle did not
  overwrite his stance. Tane and Haoran both showed the moving upright and tired guards in their actual match.
- The probe sets stamina and the existing exhausted sprite for the isolated tired comparison. It does not claim a complete match,
  natural fatigue progression, physical device performance or Josh's visual approval.
- All 11 cached real-model atlases retain every pixel outside the seven edited cells, existing 2048 × 2464 dimensions and identical
  bottom ten-row boot masks within each character. Ground remains atlas row 220 and crown varies at most one pixel from posture,
  not scaling. [Atlas receipt](atlas.json). Total compressed atlas change is +302,196 bytes across all models; the browser still
  loads only the booked match assets and does not render extra WebGL passes each frame. No GLB or skin-texture edits.

Rebake only the idle cells with `CHROME_ANGLE=swiftshader node tools/roster/faces.mjs --idle-only --model=<id>`. Use one
source model per invocation on a low-memory host and update the manifest to the new hashed paths atomically.
