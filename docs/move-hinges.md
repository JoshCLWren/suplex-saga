# Sampled knee and elbow directions

Run from the repository root before rendering. The two trailing arguments select an outcome and exact key. Omit the key for the physical sampler's 15 Hz timeline including authored keys. Omit both for all outcomes.

```sh
pnpm exec esbuild tools/moves/hinges.ts --bundle --platform=node --format=esm --packages=external --outfile=node_modules/.cache/hinges.mjs
node node_modules/.cache/hinges.mjs moves/iron_forearm.json lazaro-echevarria tane-whakatau hit impact
pnpm exec vitest run tests/hinges.test.ts
```

The strict reader, source-quality model loader (including Draco) and filePlayback supply the actual poses. Each JSON finding identifies the model, actor, joint, outcome, key or interval and time. Root, pivot and end are world points in metres. Compare the bind and current readings. For a reversal, inspect the knee or elbow pole and the upper bone's roll at the reported sample and adjacent keys. An off-axis result calls for inspection of the bend plane.

## Measurement

Following the [pinned Neko experiment](../tools/experiments/neko-joints/README.md), evaluate each side in its own bind frame. This standalone geometric check uses the game's skeleton and vector operations. It does not execute Neko or enforce its limits.

- Project the horizontal toe-to-ankle direction onto the plane perpendicular to the bind thigh. This predicts where the lower leg moves as the knee bends, even on a rig with a slightly backward resting knee. For an elbow use the bind forearm's projection perpendicular to its upper arm. A straight bind arm supplies no reference.
- Carry that direction by the upper bone's world rotation since bind. Project the solved distal segment onto that direction (`along`) and its perpendicular (`lateral`), both in metres. `flexionDegrees` is the unsigned angle between consecutive segments from geometric straight. `signedDegrees` is the angle projected into the hinge plane. It is unreliable for predominantly lateral folds.
- Direction is unknown when the lateral magnitude matches or exceeds the hinge component, or the transverse displacement is within the solver's REACH_EPSILON. These are classification and resolution rules. No population range is assumed. A negative direction within a rig's own reverse bind bow (plus the angular equivalent of the solver epsilon at that segment length) also stays unknown.

Exit 1 means at least one reversed bend. Otherwise unknowns exit 2, including unavailable data or no matching sample. Exit 0 means every sampled direction was forward. No range, axial twist, support, between-sample motion or visual quality is certified. This opt-in report never changes a pose or Ready status.

## Reproduce the move-file control

This makes two temporary copies of Iron Forearm with identical limb targets. The left arm is clear of the torso so the elbow fold is distinguishable from a sideways turn. Only the signs of the two poles change between copies.

```sh
fixture=$(mktemp -d)
node - "$fixture" <<'JS'
const move = require('./moves/iron_forearm.json');
const actor = move.results.find(r => r.id === 'hit').poses[0].attacker;
actor.hips.up = 0.75;
actor.chest = { bend: 0, side: 0, twist: 0 };
Object.assign(actor.leftHand.target, { forward: actor.hips.forward, up: 0.8, right: -0.5 });
actor.leftHand.palm = null;
for (const sign of [1, -1]) {
  actor.leftFoot.knee = { forward: sign, right: 0, up: 0 };
  actor.leftHand.elbow = { forward: -sign, right: 0, up: 0 };
  require('node:fs').writeFileSync(process.argv[2] + '/' + sign + '.json', JSON.stringify(move));
}
JS
node node_modules/.cache/hinges.mjs "$fixture/1.json" kojiro-sakamoto tane-whakatau hit start
node node_modules/.cache/hinges.mjs "$fixture/-1.json" kojiro-sakamoto tane-whakatau hit start
```

In this casting the forward control exited 0. The reversed copy exited 1 with Kojiro's left knee at −91.07° and left elbow at −65.13° in their signed planes. The actual-rig tests separately rotate each joint from geometric straight on both sides of Kojiro, Tane and Lazaro. They use the Neko experiment's 40° stimulus and check sideways folds, whole-body rotation and distal twist.
