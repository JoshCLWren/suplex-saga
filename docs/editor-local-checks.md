# Editor integration: local acceptance (#621)

Integration branch: `dot/editor-integration`. No release from this branch. Source tests do **not** establish the actual roster's appearance or contact quality.

## Provenance and setup

- Editor blend + turn base: dc1c40430b2fc0e2ddd9c312ef95d8bc4d9f6658.
- Timeline/version storage: 4a309479580c3b752c107e1a5fda2bffe70cb026.
- Owner's opengame playtest fix: d917f049339a33da7bfcef0eebd4f99a2ff4eba4 (merged with true parent history at 450fa282cdbe6d05c8dcd6669e2fc57b3e2800b1).
- Creation lane: 6fdd1f31d8d0b0081f055fd5a274594d253f84bb merged at c978ed5869143c001726d2d030032732d5f434f1.
- Measured clipping and pose controls: f060e7759333022ad84e02442044fbf823816d42 merged at d30235f56dc6f91267455577a27eb5978901aa42.
- Conversion setup candidate: 00bb8c0aae2f505fab0825f934e30901890fc486; integration pending game-loading handoff. See docs/clip-setup-inventory-618.md on that branch for source-only limitations.

On the owner machine, use a separate checkout with the ignored/private model packs copied from the working game setup (not committed). Node 22+, pnpm 10.15.0, Chrome, network to the game CDN. Verify assets/3d/packs and assets/3d/match/wrestler.glb actually exist. Don't overwrite any local work.

```sh
git fetch origin
git worktree add -b local/editor-acceptance ../editor-acceptance origin/dot/editor-integration
cd ../editor-acceptance
pnpm install --frozen-lockfile
pnpm editor
```

Open http://127.0.0.1:8001/file-editor. At 1280x800, then phone width, test two actual roster pairs (including small/huge); select a move, orbit and each fixed view, all key and intermediate poses, drag limbs and hips, pinned feet/grip release, turn/blend, separate speed and play loop. Drag a named key, set impact, undo, select Ready, reload and restore an older revision; export checks both draft and ready. Ready currently saves only in the browser's IndexedDB, not the private hosted store; implement hosted VersionStore before relying on that. Do not clear site data. Export a JSON backup.

## Extract / compare real clips

Use the extraction setup inventory; verify the actual binary contains both A/B animations, including Running Big Boot and Superkick, before extracting. Do not blindly re-extract the owner's body slam. Top Rope Splash needs ring-aware extraction (initial corner coordinates); no claim it is currently extractable. Earlier inventory also flags named size overrides/heldPose references.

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

Source-only checks and receipts are tracked in HANDOFF.md, not repeated here. Only run the actual-model, actual-browser and hosted store acceptance outlined above.
