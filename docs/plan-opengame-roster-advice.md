# OpenGame roster — recommended approach

**Keep Phaser for the city, Three.js for the ring, and use Blender as an automated character factory.** One converted character should supply every picture of that wrestler throughout the game. The phone should do as little conversion work as possible.

The biggest uncertainty is getting the library onto claude.ai. Resolve that before spending hours converting thousands of characters.

## 1. Getting hundreds of characters onto claude.ai

The plan is substantially right about networking. [Claude Code’s artifact documentation](https://code.claude.com/docs/en/artifacts) confirms that external asset requests are blocked by the page's security policy. OpenGame's CORS support does not solve that.

**My first choice is a game with its own files, loaded on demand.**

- Ship a small catalogue containing names, metadata, asset paths and thumbnail references.
- Put thumbnails into contact sheets so browsing hundreds of characters requires few requests.
- Store each converted wrestler as an independently loadable GLB.
- Load map sprites for the current room and 3D models for the current match.
- Preload the next opponent during booking. Release unused textures, geometry and animation mixers.
- Never embed hundreds of models as base64 strings in the JavaScript bundle.

There are three delivery approaches worth testing, in order.

| Approach | Recommendation |
|---|---|
| One Claude artifact containing the whole game | Best outcome. Test its actual capacity first. |
| One complete game artifact per style | Useful if the size limit falls between one style and the entire library. Preserve the unrestricted player picker through the import mechanism below. |
| Claude game with a local file picker | Test whether the sandbox allows selecting and reading local files. An automated companion build could prepare the owner's private game data, read selectively with `File.slice()`. |

The third option keeps gameplay on claude.ai without connectors. It adds an initial file-selection step. Check whether the browser retains access between sessions. Do not distribute a standalone character pack.

Claude's documented [artifact storage allowance](https://support.claude.com/en/articles/17153992-what-are-artifacts-and-how-do-i-use-them) concerns persistent application data. It does **not** establish the maximum size of published game files.

**Run a capacity experiment:** publish disposable private test games with 10, 50, 100, 200 and 300 MB of synthetic binary files. Test file count separately. Verify publication, opening on the owner's phone, random file reads, cold launch and repeat launch. Establish whether opening the game downloads every file.

## 2. Skeleton fitting belongs in Blender

Keep the direction of `convert_opengame.py`. Fit each model once, offline, to the existing `Wrestler_A` skeleton. Continue sharing the animation library in `wrestler.glb`.

That preserves the investment in paired wrestling moves. Runtime retargeting would introduce another source of hand placement, contact and alignment errors on every phone.

I inspected the existing converted output. All nine successful GLBs have 65 skin joints, matching the existing match models. That's encouraging, but joint count alone doesn't prove compatibility.

**The converter needs hardening before a full run.**

| Finding | Fix and verification |
|---|---|
| One of ten conversions failed with `KeyError: 'LeftHandThumb1'`. | Make fingers optional. Transfer missing finger influences to the nearest available hand joint. Test the failed character again. |
| The converter keeps only the largest skinned mesh. | Preserve and process all visible mesh components. Compare input and output renders for missing hair, clothes and equipment. |
| It keeps only the first colour texture and replaces every material. | Bake multiple materials into one atlas, preserving transparency where needed. Check hair, capes and faces. |
| Unmapped bone influences can survive conversion. | Remap or reject them. Validate normalized weights, finite coordinates, joint hierarchy and inverse bind matrices. |
| The 12,000-face target isn't enforced. | Count exported triangles. Two existing outputs contain 19,041 and 33,846 triangles. Retry simplification or quarantine failures. |
| Fitting changes proportions. | Render automated contact sheets of idle, punch, grapple, suplex and landing for diverse bodies. Check both attacker and receiver. |

Keep the canonical joint positions for wrestling contact. Preserve visual differences through the mesh wherever possible. Avoid independently scaling two wrestlers during paired clips until contact has been tested.

## 3. The same wrestler on the map and in the ring

**Render the map sprites automatically from the fitted GLB in Blender.**

- Produce a transparent idle frame, four walking frames, four running frames, a portrait and a selection thumbnail.
- Use one orthographic camera, lighting setup, facing convention and foot anchor.
- The current `wrestler.glb` has 52 clips but no dedicated walk or run cycle. Acquire those once from OpenGame's animation library and adapt them to the shared rig.
- Register the rendered frames under the existing `POSE.IDLE`, `POSE.CYCLE` and `POSE.RUN` conventions in `paperDoll.ts`.
- Add an OpenGame path to `ensureWrestlerTexture()` in `characterRenderer.ts`. Keep the old doll renderer intact.
- Use compact sheets with explicit Phaser frame numbers. Allocating the existing 85-frame doll sheet for every new character would waste memory.

For the ring, pass the two actual wrestler identities from `match3dBout.ts` into `MatchStage.start()`. Replace the hard-coded `painted_a.glb` and `painted_b.glb` loads with their selected models. Keep the shared clips.

The same identity must also reach conversations, portraits, recruitment, prison, championship screens and previews. Disable doll-specific customization and recolouring for these characters.

Cage, tag and map fights currently take different rendering paths. Generate their required poses from the same models until those modes have full 3D staging. Never silently substitute an existing wrestler.

## 4. Theme selection, the draw and choosing your wrestler

I would make new game a three-screen flow.

1. **Choose a world.** Large illustrated style cards using actual characters sampled from each style. Start with Stylized 3D.
2. **Meet the 64.** Show the random draw as a scrollable portrait grid with OpenGame names. Allow another draw.
3. **Choose your wrestler.** Default to the drawn 64, with an equally accessible **All Characters** tab, name search and a random button. Tap for a rotating preview and existing wrestling statistics.

Use catalogue `styles` for the owner's launch themes. Keep `genres` and `themes` available as additional metadata. They describe different things.

Sample 64 distinct successfully built IDs without replacement. No gender, occupation or subjective suitability filters. No manually assigned labels.

If the selected player is outside the draw, my recommendation is to replace one randomly selected slot with that player, retaining exactly 64 active wrestlers. Confirm that interpretation with the owner before implementation.

Save the selected style, draw seed, ordered character IDs and player selection. Reloading must reproduce the same world. Preserve the exact OpenGame names, even where display names repeat.

## 5. Mapping onto the existing game

Keep the existing 64 gameplay slots and `WrestlerTemplate` structure. Give each slot an OpenGame asset ID separate from its gameplay ID.

| OpenGame field | Existing game use |
|---|---|
| `id`, `name` | Asset identity and exact display name |
| `styles` | Launch theme and draw eligibility |
| `body` | Existing `Build` and weighted archetype selection |
| `roles` | Existing role text and secondary archetype influence |
| `themes`, `genres` | Wrestling style weighting, flavour and biography |

For example, Heavy biped favours Powerhouse, Lean biped favours High-Flyer, and Athletic biped favours Technician or All-Rounder. Unrecognized values get a seeded random choice from existing types.

Reuse current stat budgets, growth, moves, recruitment costs and progression. Keep randomness within those budgets. A visual theme should never automatically produce a stronger roster.

`src/data/roster.ts` currently builds four handcrafted and sixty procedural wrestlers at module initialization. Both `WRESTLER_TEMPLATES` and `ALL_WRESTLER_LIST` need updating together before stable generation. Audit name randomization, saved template restoration and staff templates derived from roster entries.

## 6. Props

Start with the existing `WEAPON_CATALOG` as the inventory of required objects.

Use scripted Blender geometry for folding chairs, trash cans, bats, pipes and tables. These are simple reusable rigid objects. Give each a consistent scale, hand-grip origin, ground orientation and optional broken state.

Attach held props to the appropriate hand bone. Reuse the same GLB for dropped objects and generated map sprites. Keep damage, durability and ownership in the existing gameplay systems.

[OpenGame's free character and animation tools](https://opengame.io/blog/introducing-opengame-gcd) are worth using for motion sources. I couldn't verify a comparable free prop catalogue from the maker. Check individual asset licences before adopting another library.

## 7. Other facts to correct before scaling up

- **Size:** The nine local outputs total about 4.1 MiB, ranging from 345 to 846 KiB. At that sample's average, 535 characters would consume roughly 240 MiB before sprites. Benchmark a representative sample from each style.
- **Draco:** The converted GLBs require both Draco and WebP. `threeLoader.ts` exposes no `DRACOLoader`. Test the decoder, workers and WebAssembly inside the actual artifact alongside an uncompressed control.
- **Build reliability:** `build.py` writes `roster.json` before conversion succeeds and skips existing files regardless of converter changes. Publish a validated success manifest with source hashes, converter version and compression settings.
- **Catalogue:** Recount distinct IDs, style membership, missing fields and series distribution from a dated catalogue snapshot. The first ten local examples are all Venn variants.
- **Licence:** The [official licence](https://raw.githubusercontent.com/opengamehq/game-character-database/main/LICENSE.md) explicitly permits finished browser games, including downloaded game files. A private repository alone doesn't authorize redistribution. Keep converted assets integral to the game.

## 8. Smallest playable slice and order of work

| Order | Deliverable |
|---|---|
| 1 | Prove Claude file capacity, selective loading and Draco decoding on the phone. |
| 2 | Convert two visually different wrestlers. Show them walking on the map, enter a singles match, perform a suplex and return to the map. |
| 3 | Repair the existing phone match presentation problems in #590 and #596. Verify a complete match, including the finish. |
| 4 | Harden the converter and build 65 successful characters of one style. This is enough to demonstrate a 64-person draw and choosing someone outside it. |
| 5 | Implement the picker, template mapping, save/reload and stable generation. Give the owner a private playable preview. |
| 6 | Expand to the whole first style, add props, cover remaining match modes, then add other styles. |

Test at 390×844, 844×390 and 1280×800. Measure cold start, room changes, match loading and memory after repeated matches. Keep the existing assets and renderer available throughout development. Require owner acceptance before release.

**My strongest recommendation:** make the two-character map-to-ring demonstration the first milestone. It proves the identity, animation, delivery and phone-rendering decisions together. Converting 2,375 characters before that works would multiply every mistake.

No files were edited. I inspected the code and existing binary outputs, but did not run Blender or publish a Claude artifact. Jev consultation was unavailable under this session's approval policy.