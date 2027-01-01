# Restore actual source-quality move strip (#801)

Native GPT-6.2 Sol author. Exact source checkpoint `c86afd229725d7849297b5afdc3f44f30dc37a36` on main `5ed09645066efab453b8f4c360ab27df009c88d5`. The old command was reproduced before editing on that exact main:

```
node tools/moves/strip.mjs body_slam hit kojiro-sakamoto tane-whakatau
TypeError: Cannot read properties of null (reading 'join')
  at tools/moves/strip.mjs:45
```

Standalone typed-strip page now loads its own esbuild bundled entry (same pinned shared `loadThree`), no CDN/module-map scrape, no game HTML and no legacy `wrestler.glb` clips. `drawing(false)` takes shared `loadMen`/`manBytes` using exact source-quality manifest IDs. Without IDs the command chooses two source-quality starters. Existing explicit defender/attacker and size overrides remain; a chronological `poseSequence` uses shared `stripMoments` to retain named samples and fill sparse results. Existing `drawing()` legacy clip API remains unchanged; no reconstruction or new processing of old clips. `fromClip.mjs` shares old HTML limitation but is deliberately a separate legacy task because it requires true source clips.

## Actual visual proof
At exact changed source on real models with local Chromium software rendering, ran the following normal commands (CLI equivalent of pnpm scripts):

```
CHROMIUM_PATH=/tmp/chromium node tools/moves/strip.mjs body_slam hit kojiro-sakamoto tane-whakatau
# exit 0, node_modules/.cache/body_slam-hit.png (~499KB)
CHROMIUM_PATH=/tmp/chromium node tools/moves/strip.mjs body_slam hit tane-whakatau kojiro-sakamoto
# exit 0, same default output filename (~502KB)
node tools/moves/strip.mjs body_slam --reference all medium medium
# exit 0, hit/miss/blocked reference SVGs, explicitly no meshes, clothing, props or ring
```

[Kojiro → Tane](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/real-strip-801/body-slam-primary.png) and [Tane → Kojiro](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/real-strip-801/body-slam-reverse.png) show all fourteen named Body Slam poses at 1440×1280, full bodies and mat in every sample including vertical lift, release and recovery. The visible models use unchanged full source textures. Both CLI runs printed output paths without page errors. Actual PNGs copied after each command (CLI retains the existing same `<id>-<outcome>.png` filename). This is a contact sheet, not continuous animation, direct phone acceptance or triangle-intersection proof. Existing camera remains fixed, very wide moves may require actual continuous renderer framing; no camera or engine change.

Two narrow regression specs independently check: standalone runner doesn't require root `index.html` at all, assets served at local origin, bundled entry handed to browser, source-quality starter defaults and explicit reverse cast + sizes, output/correct cleanup; shared typed model loader avoids requesting legacy clip library, while existing default legacy drawing is unchanged. Reference SVG tests unchanged. Typecheck/lint/size and focused 7 tests pass. No game, model, rules, Ready state, release version or deployment changes.

Final branch is applied to the reviewed combined main `7804e2fa42ceacc82882ce8933d7a8dadd11af6d` (three approved move statuses, five bookable roster roles, authoring runbook). It keeps the actual strip implementation and Body Slam bytes unchanged; only rebase, focused test inclusion and verified guide/runbook caveats are updated.
