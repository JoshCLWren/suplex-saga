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

Nothing here proves natural support, floor contact, reasonable timing, or that a move looks good. This probe tests the rest pose and injected rotations, not an authored move or the reported kneel. Next slice: during offline move sampling, keep one Limits instance per actor in bind pose; query each elbow and knee after the *existing* game poser evaluates a frame. Report actor, side, frame and signed direction without changing the pose. Keep support and contact checks separate.