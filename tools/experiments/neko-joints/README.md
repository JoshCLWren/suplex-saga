# Neko joint limits: authoring-only experiment

Use [Neko Animator's Limits.tooFar](https://github.com/neko-legends/neko-animator/blob/55d3d5fe547ad563016947c393b7f550a66cd360/src/core/limits.ts) on already-posed humanoid joints. Do not clamp the wrestler during playback. Neko uses the bind pose and body-relative axes; a world-space Euler angle is not a knee angle. Neko is MIT (copyright 2026 Neko Legends); preserve their notice if vendoring. This PR vendors no upstream code and adds zero game bundle bytes or dependencies.

From the game repo with pnpm dependencies installed, check out the pinned source (source only; do not fetch the models or Electron). The probe reads actual GLB bind transforms, joints and parentage, not meshes/textures. The game already has Three.js 0.170 and esbuild.

```sh
NEKO=$(mktemp -d)
git clone --filter=blob:none --no-checkout https://github.com/neko-legends/neko-animator.git "$NEKO"
git -C "$NEKO" sparse-checkout set src/core
git -C "$NEKO" checkout --detach 55d3d5fe547ad563016947c393b7f550a66cd360
NODE_PATH="$PWD/node_modules" pnpm exec esbuild tools/experiments/neko-joints/probe.ts \
  --alias:@neko="$NEKO/src/core" --bundle --platform=node --format=cjs --outfile="$NEKO/probe.cjs"
node "$NEKO/probe.cjs" assets/3d/source-quality/{kojiro-sakamoto,tane-whakatau}.*.glb
```

Results: Kojiro and Tane each mapped 52 slots. All eight resting joints passed. All eight deliberate 40° backward knee/elbow rotations failed, identically on repeat. Seven of eight forward 40° controls passed. Tane's right elbow reported 1.779° sideways on the forward control: do **not** silently loosen global tolerances or treat the check as a release gate. Inspect that rig and test accepted clinical-looking poses before enforcing. Measurements are angular overages beyond Neko's calibrated interval, not absolute joint angles.

Nothing here proves natural support, floor contact, reasonable timing, or that a move looks good. This probe tests the rest pose and injected rotations, not an authored move or the reported kneel. 

## Check game-posed recovery frames

With the same pinned source and installed game dependencies, run the real game sheet poser on the actual skinned GLBs. No browser, WebGL, generated media, edits to poses or gameplay dependencies. The CLI uses the frames that exist in the game checkout: a branch without GETUP_* can validate idle/down sheet poses but does **not** exercise the candidate get-up.

```sh
NODE_PATH="$PWD/node_modules" pnpm exec esbuild tools/experiments/neko-joints/frames.ts \
  --alias:@neko="$NEKO/src/core" --bundle --platform=node --format=cjs --outfile="$NEKO/frames.cjs"
node "$NEKO/frames.cjs" assets/3d/source-quality/{kojiro-sakamoto,tane-whakatau}.*.glb
```

Each JSON line reports model, sheet frame, named phase and four joint readings. Missing joint mapping/limit is **unknown**, never a silent pass. Capture errors (including unsupported compressed geometry) exit nonzero. A warning is advisory and exits zero. Only the worst joint direction per joint is returned by this upstream API; a changed worst direction does not prove all other violations are gone.

Compared the source at [original recovery](https://github.com/JoshCLWren/suplex-saga/commit/45531efb8e05b79e97364a1b17fb6766d6e54a88) and [revised recovery](https://github.com/JoshCLWren/suplex-saga/commit/6987eefa81d761493b97a8c0f3e0a71b0623881b), using game poseFor/matchIdlePose and Poser.apply on Kojiro and Tane. Both versions produced 11 named frames per wrestler, 88 readings per revision; a second revised run yielded byte-identical JSON.

| Tane / frame | Original worst direction | Revised worst direction |
| --- | --- | --- |
| left elbow, roll 89 | 33.07° backward | 23.29° sideways |
| right knee, knee-under 91 | 42.75° sideways | 42.75° sideways |
| right knee, crouch 95 | 28.40° backward | 28.40° backward |
| right elbow, standing idle 0 | 2.28° sideways | 2.28° sideways |

This is a way to **locate** suspect frames for a human author, not an acceptance test for the feel of the motion. Mild warnings on accepted idle and the forward control need visual calibration. Toe-direction hinge comparison and sample-to-sample support/continuity remain separate. This tool reads named sheet poses, not every interpolated animation or authored move.
