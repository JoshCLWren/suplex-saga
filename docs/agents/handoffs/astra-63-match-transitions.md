# Astra 6.3 match transitions, #596 / #590

Base main 65b22b3b3f39b9ccbdd3daebbdc116c7848b200e, branch `codex/match-transitions-596`.
Keep a continuous world pose per singles wrestler across approaches, paired hits, misses, mirrored roles,
knockdowns and recovery. Keep the live 3D mixer. Dot integrates and releases. Leave camera, staging,
ringside actors, art, saves, versions and dist alone. Independent reviewer required. No merge.

## Initial checkpoint

Only this file changed. Read repo guidance and issues. Freebuff 45cdcf0 changes matchStage.ts and moveFrames.ts.
Dot b9f47ec owns matchActors.ts and battle hooks. Coordinate shared playback hunks on #596 before edits.
Reported air hits and resets still unverified. No tests yet. Direct clone requires credentials here.
Next inspect clip origins, terminal poses and callers, then reproduce with both attack directions.

```sh
git fetch origin codex/match-transitions-596
git worktree add --detach ../transitions origin/codex/match-transitions-596
cd ../transitions
pnpm install --frozen-lockfile
pnpm check
pnpm dev
```

At http://127.0.0.1:8000 start a singles match, tap through jabs, slam and recovery to finish at
390x844, record motion and repeat checks at 844x390 and 1280x800.

## Audit

Reconstructed the isolated worktree via #602 archive plus main blobs. Verified git tree
3c6e44cba66cc7a8dcea26722fca470bed8585b7 equals main, including wrestler.glb. Only this note changed.
Local pnpm 11 required enabling esbuild install in untracked workspace config. Baseline pnpm check passed 485/485.
Coordination posted at https://github.com/JoshCLWren/suplex-saga/issues/596#issuecomment-8165492414.

Reproduce with `rg 'idleAll|moveEndsAt|finishMove|playMove' src/scenes/three`. The capped mixer clock
can lose time against the wall timer. That timer supplies false/false before strikes.ts resolves stance.
idleAll then rewinds both mixers to fixed homes even for repeated sync. Three 0.170 sampling of main
pelvis world x shows snap suplex A/B swap order from -0.04/+0.66 to -0.63/-2.33. Idle adds -0.08 to wrapper x.
Next use one timebase, blend from displayed skeleton into frame zero, keep paired transforms rigid through
contact and anchor recovery at actual endpoints. No visual checks yet. No changes to actor or camera ownership.

## Playback WIP

Changed src/scenes/three/matchMotion.ts, src/scenes/three/matchStage.ts, src/scenes/three/match3dBout.ts and this file.
Blend the last rendered bones to the incoming frame zero in the new wrapper, correcting pelvis arc.
Use elapsed clip time, clamp the final frame and wait for the battle outcome. Anchor idle or Roll at the
endpoint, preserve low landings, track shadows. Sequence guard ignores stale move completions.
pnpm check passed 485/485 after fixing a Point type error and lint. No camera changes.
Browser verification pending. Next check missed grapples, recovery interruptions, looping idle and spacing,
add regression tests and record all three views. Run `node scripts/build.mjs --serve` for in-memory bundling,
start new game, then `window.game.startMatch('singles')`, tap Ring the Bell and choose moves through the finish.

## Main-based checkpoint

Same three source files plus tests/match-motion.test.ts and this note. pnpm check passed 488/488.
Added per-frame stance/down/KO sync for changes outside the ordinary move callback, preserved back facing,
actual-time completion via whenMoveDone(), retry guard, hold/release segment and failed grab cutoff.
Earlier fdfd073 phone match tapped to defeat by pin (169 samples), landscape to defeat (153 samples).
Reproduced outside upright and Camel Clutch releasing during hold there. New fixes need integrated replay.
Main still lacks the camera and actor work, so suplex landings cropped. No release or self-review.
Dot supplied integration base ed775da75d8477687cfd0df3f24515497a50556b on #596. Continue on
codex/match-transitions-596-integrated with the same handoff file. Do not merge both implementations.

## Integrated branch start

Current branch codex/match-transitions-596-integrated, base ed775da75d8477687cfd0df3f24515497a50556b (Dot's staging, actors and #591).
Main-based checkpoint ba95c33adf7eb8a33fb9e30280a5f03f32a3af8b. Verified all tracked blobs against Dot's tree.
Only this file changed at branch start. Same boundaries. Preserve whenMoveDone and actor events.
Next port helper and test #596 f1488 (down outside) and f1782 (beaten after leg drop) through pin and return.
Reproduce as above substituting the integrated branch, then in a disposable checkout:
`pnpm build && THROW_TEST=1 WIDTH=390 HEIGHT=844 node tools/playtest/phone-match.mjs`.
Do not commit build output. No integrated tests yet.

## Integrated playback WIP

Changed src/scenes/three/matchMotion.ts, src/scenes/three/matchStage.ts, src/scenes/three/match3dBout.ts, tests/match-motion.test.ts, src/scenes/three/presentation.ts and this handoff. Preserved camera, MatchActors, whenMoveDone,
event names and travel arc. One motion object per Fighter, shared clip transform, readPoses samples live
battle units, hold until release, cover anchored at fallen pelvis. pnpm check 491/491 passed.
390x844 capture started. Still unverified outside landing/return, pin, interrupted recovery and both wide
sizes. Next run targeted browser regression in addition to the full match. No independent review yet.

## Targeted regression and first full match

Before the follow-up at 9ba40a3: 390x844 passed through victory by pin and back to map, 14 tapped turns,
1,657 frames probed, 818 moving pose changes, 0 cropped frames, 0 camera leaks, no request or page errors.
Both throws were held. Dot identified that a side swap could assign the wrong heave clip.
This update changes matchMotion.ts, matchStage.ts, presentation.ts under src/scenes/three, adds
tools/playtest/match-transitions.mjs and updates this note. Separate the attacker slot from direction,
restore omitted bind channels before sampling, account for wrapper travel in blends, leave space at return.
The targeted test previously failed with standing floor pelvis y=0.094 and revealed re-entry overlap.
Now pnpm check passed 491/491 and Prettier passed. Targeted runs at 390x844, 844x390, 1280x800 all passed,
largest instantaneous bone displacement 0.000000121 m across measured switches. Includes jabs both ways,
side swap, leg drop, pin, both heave roles, down outside, run-in, rise and clear return.

```sh
npm install --prefix /tmp/transition-three three@0.170.0
export THREE_PACKAGE_DIR=/tmp/transition-three/node_modules/three
# Set CHROMIUM_PATH to the local Chromium executable if Chrome is unavailable.
node tools/playtest/match-transitions.mjs
```

Next finish the second full phone capture and attach evidence. No claim of physically testing a device.

## Fast re-entry fix and evidence

The next live match at b9f05a9 reached an actual throw to the floor. The player stayed down through
count 2 and rolled up only after permission, but tapping Get In during Roll exposed a stale FLOOR_Y
callback, leaving him knee-deep inside the ring. Changed src/scenes/three/matchMotion.ts to return
control to live sync after travel instead. Updated tools/playtest/match-transitions.mjs to interrupt
the get-up at 450 ms at 390 and 1280 widths. 844 waits for a full floor get-up. All three passed,
including upright re-entry, with the same maximum measured displacement. pnpm check passed 491/491.
Added docs/evidence/match-transitions-596/{390x844,844x390,1280x800}.jpg.
Read in row order: ready, left and right jab, swapped landing, attacker recovery, leg drop aftermath,
pin, floor hold, rise, re-entry. Isolated WebGL only. Next finish fresh 390 match and attach recording.

## Independent review target

Use only codex/match-transitions-596-integrated against dot/phone-match-596 at ed775da75d8477687cfd0df3f24515497a50556b.
Tested game code d641ae0a73fbe0653e546cec5dead67340112d32. This checkpoint adds only this note and
match.mp4, receipt.json and taps.txt in docs/evidence/match-transitions-596. No version or dist changes.
Exact clean worktree setup for review:

```sh
git fetch origin codex/match-transitions-596-integrated dot/phone-match-596
git worktree add --detach ../verify596 origin/codex/match-transitions-596-integrated
cd ../verify596
pnpm install --frozen-lockfile
pnpm check
node scripts/check-format.mjs ed775da75d8477687cfd0df3f24515497a50556b
npm install --prefix /tmp/transition-three three@0.170.0
export THREE_PACKAGE_DIR=/tmp/transition-three/node_modules/three
node tools/playtest/match-transitions.mjs
pnpm build
THROW_TEST=1 WIDTH=390 HEIGHT=844 node tools/playtest/phone-match.mjs
```

Used a separate disposable build directory with identical src and pinned local Three/Phaser, Chromium 158
SwiftShader using CHROMIUM_PATH. pnpm check passed 94 files, 491 tests. Format passed six code files.
390x844 full game from New Game through two successful throws to the floor after a side swap, returns,
missed slam, exploder and vertical suplex, down through count three, victory and back to map. Seven tapped
turns, 1,232 animation frames measured, 480 pose changes in 642 moving frames. Zero cropped bone frames,
old camera leaks, page or request errors. Inspected sampled frames throughout the recording.
Video 129.2 seconds / 1,211 images. Outcomes vary. The leg drop was a separate scripted check.
Additional full UI opening through Quick Jabs at 844x390 and 1280x800 used the same phone harness stopped
after one move, 165 and 138 frames respectively, no camera leak, crop, request or page errors.
Not device hardware testing or all move combinations. No dedicated visible apron shoulder impact during
the special return, reported to Dot on #596 (ringside event ownership). Next independent review and Dot
integration only. No merge or release by Astra.

## PR #604 browser gate

Initial GitHub run 52396729498 timed out waiting for Sidewalk Slam. Failure artifact career_06_failed.png
shows page 6 of 8. Both harnesses allowed only five Next clicks. Updated tools/playtest/career.mjs
and tools/playtest/phone-match.mjs to visit through a full cycle and stop on a repeated page.
Only these two test files and this note changed since 80a319a. The recorded game code is unchanged.
pnpm check passed 491/491 and format passed eight files. Both loops tested in Chromium on an eight-page
fixture, finding Sidewalk Slam after seven taps and stopping after eight for an absent key.
Reproduce from the disposable built checkout with `node tools/playtest/career.mjs` in Chrome. For a
deterministic UI check, choose Sidewalk Slam when offered on a late page and verify the last page is reachable.
Next follow the latest PR checks and request independent review at the new SHA. Dot alone integrates.
