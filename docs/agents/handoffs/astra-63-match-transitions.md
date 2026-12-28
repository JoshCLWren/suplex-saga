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
