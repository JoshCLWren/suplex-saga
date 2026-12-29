# Plan: random rosters from the OpenGame character library

December 28. The owner's plans, in one place. Issues #605 (roster) and #606 (props).

## The vision (owner; do not change it)

A wrestling game that uses random character assets based on the theme the player picks at launch. Starting small with
one theme is fine.

- At the start of a game the player chooses a style (theme). The game picks 64 random characters and they are in the
  game.
- The player can choose any of the hundreds of characters, not only those 64.
- All the styles eventually; the owner decides which are best by playing.
- The characters replace our wrestlers, in the ring and walking the city map. The same man in both places. No mixing,
  and no getting hung up on 2D against 3D.
- Characters keep their OpenGame names.
- Their details (body type, role, themes) map onto our existing types without reinventing much of the game.
- No labelling of characters. Keep it random.
- As automatic as possible: no manual steps per character.
- The game stays on claude.ai, without connectors (MCP).
- The 3D props the game needs (chairs, trash cans and so on) should be 3D too, from free tools. The OpenGame maker's
  other free tools and repos are worth using.
- Delete nothing of ours yet, so we can come back to it.
- The owner sees it before it is released to the game.

"Random with no labelling" means women are in the draw and will wrestle men. This replaces the earlier rule that men
and women never fight, for this roster; the owner was told.

## Facts checked today

- Library: https://opengame.io/gcd, 2,375 rigged humanoid characters (Mixamo bone names, 1.8 m), about 600 of them
  variants of five series. Public API, no key: `https://characters.opengame.io/v1/characters`, `/catalogue.json`.
- Licence: free in a game, including one that is sold; never redistribute the files or put them in a package or
  library. Our repo is private.
- Their server allows cross-origin requests, but a claude.ai artifact page cannot fetch from other hosts. It can load
  its own files, and scripts from cdnjs / jsdelivr / unpkg.
- Fitted to our skeleton (`Wrestler_A`) in Blender, their meshes play all our move clips unchanged.
- Size per character: 10 MB as downloaded; 260 KB at 8,000 triangles, 512 px WebP, Draco; 360 KB at 12,000 triangles (blotchy skin; 30,000 at 1024 px, about 650 KB, looks like the original),
  768 px. Stylized 3D is 535 characters, so about 190 MB.
- Unknown: the total size a claude.ai page accepts; whether Draco decodes inside the page; load time on a phone.

## Where the work is

Branch `feat/opengame-wrestlers` (worktree `suplex-saga-opengame`), uncommitted.

- `tools/blender/convert_opengame.py`: fits one character to `Wrestler_A`, thins and compresses it.
- `tools/roster/build.py`: downloads and converts the catalogue, writes `roster.json`; safe to rerun. Output goes to
  `suplex-saga-art/opengame/roster/`, not into git.
- Not started: theme choice at launch, the random 64, choosing your wrestler, loading models in the match, map sprites
  rendered from the same models, mapping their details to our types, props, the page upload.

## The game today

TypeScript, Phaser 4 for the map and menus (2D sprite sheets built by `src/systems/paperDoll.ts` and
`characterRenderer.ts`), three.js for singles ring matches (`src/scenes/three/matchStage.ts`, two GLBs and the clips
in `assets/3d/match/wrestler.glb`). Cage, tag and brawl fights are still 2D. Played mainly on a phone.
