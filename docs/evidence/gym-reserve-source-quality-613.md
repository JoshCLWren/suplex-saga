# Native source-quality gym reserves (issue 613)

Josh's approved small-gym decision prioritizes a few good wrestlers over expansion. This candidate
makes Kojiro Sakamoto, Tane Whakatau and Lazaro Echevarria the three active source-quality fighters.
Esteban Cienfuegos's actual source asset and saved record remain available, but he is explicitly
held from ordinary gym booking because the cold readiness performance is not good enough yet.

## Exact source assets

The official [Esteban](https://opengame.io/gcd/esteban-cienfuegos) and
[Lazaro](https://opengame.io/gcd/lazaro-echevarria) model-only GLBs were retrieved directly from
OpenGame. The rendered portraits confirm the existing adult male masked wrestler and adult boxer
identities; neither is a substitute NPC. The independently reviewed `preserve.py` adapter changes
joint aliases and whole-scene facing, leaving the original binary payload unchanged.

| Fighter | Original SHA-256 | Game-use SHA-256 | Game-use bytes | Native vertices |
| --- | --- | --- | ---: | ---: |
| Esteban | `73b7a2a9ae14c1e999b075481e832476118f68bf770e37f40abe40a907cefbe5` | `3a55ed84c813d6367b88c50047a389b6ea933e3077eab68f48861bfd8c9a5a40` | 5,259,432 | 127,516 |
| Lazaro | `3ed7700100567b8446779f3ade9e44097b0eb1fc61f34407f9c7103bad3c04be` | `096a1062bf570fc7e4ff2399a161c80c45adc7494ad8ada6aecebbe0cf571e1c` | 5,460,156 | 155,274 |

Both have 52 native skin joints, unchanged Draco geometry, PBR material, and native embedded
4096²/4096²/2048² texture sizes. No mesh/texture degradation, no new paintings, no mass pack
rebuild. Source use and redistribution are limited to the game licence in LICENSES.txt.

Their full-source overrides keep original packed identities and face cells (96 and 252). The
421 packed rows and pack offsets are byte-for-byte untouched; the combined pool remains 423 unique
identities. They use the same authoritative identity in game and editor. The two native model
files, individual 360×600 portraits, and lossless 2048×2464 caches are independently lazy assets.
Each cache has exactly 29/29 required, nonblank production-poser support frames; a few inherited
run frames touch the bottom cell edge (Esteban 66/68, Lazaro 66). This does not claim every pose
is polished. Actual typed moves still render the native live mesh, not the cached support image.

Generate only the specific assets on a machine with Chrome, pinned dependencies and the adapted
models; do not rebuild all old packed faces:

```sh
node tools/roster/faces.mjs --source-only --model=esteban-cienfuegos --model=lazaro-echevarria
node tools/roster/faces.mjs --gym-only --model=esteban-cienfuegos --model=lazaro-echevarria
```

The cache filenames preserve model and PNG content hashes. Offline cache rendering took 53.162s
(834,177 bytes, b342b68d) for Esteban and 40.518s (639,370 bytes, 7be959d2) for Lazaro.

## Actual browser verification and hold decision

In separate cold 390×844 software Chromium contexts, ordinary title/new game → gym booking →
actual in-ring menu loaded Kojiro plus the intended native reserve and Darius. Pressed the actual
Quick Jab button and let the natural turn complete. No game state fixture, no packed-model
request, no page errors/missing assets, and no other full source GLB request. Both current pair
canvases had nontransparent rendered pixels. Screenshots:

- [Esteban menu](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/gym-esteban-menu.png), [Esteban live jab](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/gym-esteban-jab.png)
- [Lazaro menu](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/gym-lazaro-menu.png), [Lazaro live jab](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/gym-lazaro-jab.png)

| Reserve | First menu cold | Actual natural turn | End JS heap |
| --- | ---: | --- | ---: |
| Esteban | 62.026s | Foe HP 130→120, native pair canvas 21,733 nontransparent pixels; returned to normal menu | 26.23 MB |
| Lazaro | 11.314s | Foe HP 182→172, native pair canvas 18,896 nontransparent pixels; returned to normal menu | 22.55 MB |

A bounded isolated Esteban diagnostic measured the GLB plus PNG bytes in 116ms, PNG atlas decode
94ms, embedded texture decode 350–683ms, JS Draco worker/startup/decode 1.529s and total parse
1.973s. Comparing the same installed Three decoder's WASM build gave 642ms total parse and
identical position, normal, tangent, UV, skin-index/weight and index array hashes. That ~1.3s saving
cannot explain the game readiness delay; no global decoder change is justified by this evidence.

One further **readiness-only** ordinary Esteban cold booking measured 45.107s, no move attempted.
The actual game transferred both native GLBs by page t=11.026s; texture decoding finished by
t=12.630s and both exact 29-frame atlas copies were called by t=13.413s. That local trace isolates
the remaining delay to after the decode/copy calls (sheet publication/render scheduling or scene
clock; the precise GPU/timer cause is not established). No speculative timeout shortcut, prewarm of
nonparticipants, or asset reduction.

Esteban is therefore held from the initial booking area, not deleted. The existing four-record
save is unchanged and can reload; his prior win/loss/XP record and editor asset survive. The
normal gym UI and its booking API exclude the deferred model. Actual final title→gym smoke showed
exactly **two enabled opponent buttons** (Tane and Lazaro for Kojiro), four saved identities, no
Esteban portrait/GLB request and no GLB request at title. [Final active-three lobby](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/gym-active-three.png).
Only the matched active fighters' model/cache are fetched for a bout; no inactive fighter work.
This is a temporary explicit hold based on measured readiness, not a blanket visual approval.

61 focused tests across 9 files passed, including stable pack order, independent manifest path,
retry without fallback, four-record save/reload, held booking rejection, actual active booking,
match rules and existing progression. Typecheck, lint, format, size and game build passed.
No physical phone or complete natural match for either reserve is claimed; the existing selected
starter-pair full match proof remains separate. No production deployment or old pack regeneration.
