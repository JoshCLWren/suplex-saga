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
