# Referee gait and actual distal-contact count arc (#903)

This replaces the single official atlas, not the source-quality Darius GLB. The former atlas was 319,101 bytes; the replacement is 750,784 bytes (SHA-256 starts 715d58e2), 24 frames at the same 384px cell/159px per metre/362px foot anchor. The original eight gesture IDs remain. Eight measured gait frames, two descent/recovery frames and six count-arm intermediates occupy the extra cells. Approved gait pixels were preserved exactly. One runtime asset replaces the old content-addressed name; no archive media or on-device GLB load.

Offline generator: `CHROME_BIN=/path/to/chromium node tools/roster/referee.mjs` regenerates the source rig at fixed calibration; `--count-only` (when a full atlas exists) retains all approved gait/other cells and regenerates just the articulated count path. The latter was verified at pixel-level: all eight gait cells unchanged. Codex #1042 reusable palm transport/arm roll/reach helpers are applied in the actual generator, not copied into a parallel solver. First approach ends CROUCH, then raises and descends inside the existing 520/650ms windup. The prior 380ms approach and 430ms count visibility remain unmodified. Count text/audio cue is still only the existing SLAP call. Stale visual waits and timers cannot restore an outdated frame. Ordinary travel uses actual sampled support offsets at 1.312m/s and chooses its gait sample by physical distance, retaining responsive reflow/explicit travel duration; no wrestler/ref scale change.

## Actual model geometry and visual review

Source Darius actual browser skin bake replicates #1042 independent result:
- Distal weighted hand skin min gap 0.01003mm, hand-bone-weighted skin min gap 41.4528mm, actual palm-normal Y −0.85173 (~31.6° incline). This is distal skin/finger contact and improved hand orientation, **not a flat broad palm plant**.
- Wrist y128.01mm; max 149.767mm correction; forearm roll −54.34° to +7.20°, max wrist swing41.52°, all eight right elbow hinges pass; adjacent actual palm rotations max20.593°, no abrupt sign flip. No bone scaling.
- Hip y507.113873mm, front sole 0, rear knee skin1.501536mm, all support anchors invariant (zero observed difference). Fixed support plane derived once from original HAND_UP, not regrounded onto count hand.
- Gait samples use actual Darius support soles within 2cm and measured support ankle increments; eight approved cells byte-identical in the supplied replacement. This is sampled support, not a claim of continuously planted feet between raster frames.
- Visual comparison GIF shared with owner outside Git; no generated evidence media committed.

## Actual native match

Desktop controlled prior candidate proof: actual native ordinary pin, all six arc frame IDs, actual ONE/TWO/THREE, fixed count position and post-match return. Wrist-corrected final candidate actual phone proof: ordinary Kojiro vs Preecha match, resized into 390×844 before controlled legal center-down target (HP15/STA8, no forced hit or pin outcome). Actual Pin Him 6STA clicked. 276 sampled real official frames, texture only `referee_darius_715d58e2`, gait/descent and all six arm arc frames observed, first approach CROUCH then raise. Actual ONE/TWO/THREE and native victory/post-match choice panel. Count root x332.2134/y515.23, scale0.607771 throughout grounded count; no JS/HTTP errors. No claim of a newly organic full career match or all-body clipping proof.

Focused referee and actual rig tests passed (20); source lint/typecheck/file-size checks passed. Owner visual approval required before merge or deployment.
