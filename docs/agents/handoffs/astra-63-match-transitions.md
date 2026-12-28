# Superseded by [PR #604](https://github.com/JoshCLWren/suplex-saga/pull/604)

Dot requested a separate branch from the actor and camera checkpoint ed775da.
Use [the integrated handoff](https://github.com/JoshCLWren/suplex-saga/blob/090d646acc8891e5ecdf5862cca5bcbf7a53ffed/docs/agents/handoffs/astra-63-match-transitions.md)
on `codex/match-transitions-596-integrated` at 090d646acc8891e5ecdf5862cca5bcbf7a53ffed.
This main-based worktree is preserved for recovery only. Do not integrate both.
The integrated implementation fixes additional floor and side-swap defects and includes the phone video.
[GitHub CI passed](https://github.com/JoshCLWren/suplex-saga/actions/runs/52397418023) after fixing the five-tap test limit. Independent review requested. Dot owns any integration or release.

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

