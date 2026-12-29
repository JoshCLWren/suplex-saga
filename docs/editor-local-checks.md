# Editor integration: local acceptance (#621)

Integration branch: `dot/editor-integration`. No release from this branch. Source tests do **not** establish the actual roster's appearance or contact quality.

## Actual roster, camera and game playback

On the owner machine, use a separate checkout with the ignored/private model packs copied from the working game setup (not committed). Node 22+, pnpm 10.15.0, Chrome, network to the game CDN. Verify assets/3d/packs and assets/3d/match/wrestler.glb actually exist. Don't overwrite any local work.

```sh
git fetch origin
git worktree add -b local/editor-acceptance ../editor-acceptance origin/dot/editor-integration
cd ../editor-acceptance
pnpm install --frozen-lockfile
pnpm editor
```

Open http://127.0.0.1:8001/file-editor. At 1280x800, then phone width, test two actual roster pairs (including small/huge); select a move, orbit and each fixed view, all key and intermediate poses, drag limbs and hips, pinned feet/grip release, turn/blend, separate speed and play loop. Drag a named key, set impact, undo, select Ready, reload and restore an older revision; export checks both draft and ready. Do not clear site data. Export a JSON backup.

## Extract / compare real clips

Use the extraction setup inventory; verify the actual binary contains both A/B animations, including Running Big Boot and Superkick, before extracting. Do not blindly re-extract the owner's body slam. Corner-aware setup is integrated; verify Top Rope Splash actually starts at its intended corner in the original and extracted animation. Earlier inventory also flags named size overrides/heldPose references.

```sh
pnpm move:from-clip body_slam --compare
pnpm move:from-clip german_suplex
pnpm move:check moves/german_suplex.json
pnpm move:from-clip german_suplex --compare
pnpm move:strip german_suplex hit
```

The no-flag extraction rewrites the move hit data: inspect git diff and preserve other outcomes, contacts and named keys. Compare PNG frames in node_modules/.cache/compare and the strip in node_modules/.cache/german_suplex-hit.png. Compare separately for each move, because the compare directory is regenerated. Verify impact, contacts, endings and actual poses, not merely the checker. No extraction on the cloud without original model assets.

## Playable-game gate

```sh
pnpm build
node tools/playtest/career.mjs
```

That script drives a complete phone game path (390 × 844) and records screenshots in tools/playtest/shots. Inspect all pictures; also manually watch an entire match at that viewport with the edited move and a newly created move. Verify opposing body directions, contact, pin, miss/block, start/end continuity and return to map, plus no loading/request/page errors. Test actual roster and another pairing. A single successful automated script is not enough for release. Do not commit dist or version changes.

Source-only checks and receipts are tracked in HANDOFF.md, not repeated here. Keep only checks requiring actual models on this list; hosted persistence and synthetic-browser receipts belong in HANDOFF.md.
