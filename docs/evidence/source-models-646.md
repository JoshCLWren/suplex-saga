# Two source-quality fighters, integrated proof (issue 646)

The subsequent small-gym and readiness work is recorded in [first-gym-596.md](./first-gym-596.md).

The source-only adapter proof is in [source-quality-proof-646.md](./source-quality-proof-646.md).
This branch keeps its independently reviewed commit ancestry, then registers the two exact
adapted OpenGame model-only files as game assets, not a standalone asset collection.

- Kojiro Sakamoto: 9,963,248 bytes, SHA-256
  `9991fdf3c4a0a212537060793b1bd1fac99d8d158df500dc6823f34bcee7567e`.
- Tane Whakatau: 10,482,152 bytes, SHA-256
  `bacdcb5b2107ca306e1dbbebc89982471d5246eba392b4f9daa92ca0d037cfbe`.

These files retain the original embedded 4096² colour and 2048² normal/ORM texture bytes,
materials, geometry, native bind proportions and skin weights. Their model filenames include
the content hash prefix. The Game Character Database licence and exact asset pages are listed in
`LICENSES.txt`. No original model-only downloaded file is committed.

## Runtime and selector

The old 421 packed rows remain exactly in place, with two separate entries appended to the shared
runtime catalogue. The legacy pack index and shrinking tools continue to consume the old JSON
only. The two proof models are explicit picker/editor choices: default random career casting,
random player suggestions and anonymous NPC generation stay on the old packed pool until the
small curated game slice replaces it. This avoids incidental 20 MB source-model fetches. The individual model paths are requested lazily by the same loader used in the game and
modern move editor; a model load failure is reported rather than substituted. No four-model
full-quality pack and no eager GLB loading just to browse the selector.

Both source portraits are rendered from their own native rig using the existing procedural stance,
camera and game lighting at 360×600 pixels; the old face sheets remain 180×300 per portrait.
Regenerate only these two:

```sh
node tools/roster/faces.mjs --source-only
```

This uses the existing Chrome/CDN portrait generation setup. A browser binary can be supplied with
`CHROME_BIN`. Game-use GLBs and portraits are included in the same static game/editor deployment;
the staging script checks they exist. No new deployment or live bandwidth test was made here.

## Local checks

The 390×844 Chromium software-renderer proof used exact local staged code based on
`b672dfd3` (the Quick Jab Ready move and tests are unchanged). The pinned game CDN dependencies
were served from their installed versions in the isolated browser test. These are **not** physical
phone or hosted-network timings.

- Title loaded in 12.6 s on the first cold run. Searching and selecting Kojiro showed his own
  portrait and made no full-model requests; beginning a career gave the hero that exact ID and
  an unchanged 64-slot cast. The crowded legacy gym map rendered his model-generated sprite
  but other characters immediately obscured him. This is not acceptable small-roster polish.
  [Selected hero screenshot](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/source-models-646-selector.png).
- The modern editor loaded Body Slam at 390×844. Selecting Kojiro and Tane requested exactly
  the two individual GLBs, and both were visible in front/side views. Ready status arrived in
  14.6 s after selection; no extra source-quality model request. Existing pose quality, contact
  and source bulk/size mapping still need separate review.
  [Modern editor screenshot](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/source-models-646-editor.png).
- The exact game pair was booked in a disposable in-memory singles fixture using the normal
  `window.game.startMatch('singles')` debugger path, with Kojiro in the active player template
  and Tane in the booked rival. The 390×844 match card showed both exact names. The subsequent
  bell-to-`player_menu` wait exceeded 120 seconds in the software renderer, even via the
  title-to-match path to avoid the visibly crowded map. A complete match and playable release
  are **not** proven. The readiness gate waits for both full-source-generated sprite sheets and
  the watcher in the existing serial painter. The timeout doesn't identify which sheet/job was
  stuck; the small roster/readiness performance lane must measure and resolve this rather than
  weakening the gate or substituting art.
- The current 64-slot career is _not_ a requirement for the first playable slice. The wider pool
  is not curated; a small intentional adult-wrestler roster and one playable gym/arena are
  subsequent work, not a claim that the existing random world is approved.

The existing mobile map/match idle sprite sheets remain at half-size: raising every sheet's
resolution would substantially raise GPU texture memory and change all sprite scales. Source
texture detail is preserved in the actual 3D model and individual selector portrait. New model
geometry and uncompressed GPU textures can cost substantially more memory than older packed
assets; real device cold start/memory and small-roster runtime performance must be checked before
claiming release readiness.

Focused tests: 12 passed (cast, source paths/embedded materials, lazy loading/retry, portrait
switching), TypeScript and lint/file-size checks passed, game and modern editor bundled. No broad
local CI rerun, no generated `dist/` commit, no move promotion or match-rules change.
