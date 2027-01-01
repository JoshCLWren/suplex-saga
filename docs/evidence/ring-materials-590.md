# Ring materials follow-up (issue 590)

PR #714 built a second, duplicate ring. The merged real ring (#710) already
has the aligned projection, mat bounds, three foreground/background layers and
the small gym backdrop, so this follow-up ports only #714's surface materials
into that ring's render pipeline (`tools/ring/render.entry.ts`, palette and
weave in `tools/ring/materials.ts`) and regenerates the three layer PNGs:

- Woven canvas mat (generated thread-block weave; the original per-pixel noise
  tripled the static PNG, so the grain is quantized and tiled 2×2).
- Rope colours by height on every side: blue bottom, cream white middle, red
  top, with dark rope ties at three points per side spanning the rope stack.
  Near ties ride the front layer with the near ropes; the rest stay on base.
- Gold trim line around the apron under the canvas border, cream trim across
  the top of each turnbuckle pad.
- Dark brushed-steel posts/caps and lighter metal fasteners/turnbuckle links.

Nothing else moved: same camera/projection, mat bounds, layer depths and
opacity, gym backdrop, actor/referee placement, pin camera, mechanics, move
files and Vercel config. The only `src/` change is the three content-hashed
asset filenames in `RING_ART`. `dist/` is not changed in the PR (CI: Claude
Code builds it at release, docs/duet.md); screenshots used a local build.

Regenerated layers: `gym-ring-base-39c60910.png` (233 KiB),
`gym-ring-front-05255aa0.png` (24 KiB), `gym-ring-posts-2c146988.png`
(58 KiB). Total about 315 KiB, up from about 192 KiB, mostly the woven mat.

Rebuild with `node tools/ring/render.mjs`, then update the hashes in
`src/scenes/three/ring3d.ts`.

## Actual game proof, 390×844

Ordinary title → new game (Kojiro Sakamoto) → gym booking vs Tane Whakatau,
Darius Mistry refereeing, in headless Chromium (SwiftShader, Phaser/Three
routed to the local `node_modules` copies). A Quick Jab was played from the
actual menu; for the pin, a bounded fixture set Tane down at low HP and the
actual PIN HIM entry was pressed, through the referee's count to victory.
No page errors. (Two 404s on load in both runs, before and after.)

Before (current main materials):

- [standing](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/ring-materials-590-before-phone-standing.png)
- [fighting, Quick Jab](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/ring-materials-590-before-phone-fight.png)
- [counted pin](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/ring-materials-590-before-phone-pin.png)

After (ported materials):

- [standing](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/ring-materials-590-after-phone-standing.png)
- [fighting, Quick Jab](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/ring-materials-590-after-phone-fight.png)
- [counted pin, "3!!"](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/ring-materials-590-after-phone-pin.png)

Feet, referee and pin on the mat, identical before and after (the materials
cannot move anyone, and the numbers confirm it): ring box x 19.7–370.3,
y 437.2–499 in both. Standing, both wrestlers' sprite bottoms are y 476.8
inside that box, Darius's feet y 440.9 near the far ropes. During the cover,
Kojiro's bottom is y 460.5, Tane's y 476.8, and Darius kneels counting at
y 484.9, all on the mat surface in the widened pin framing. The screenshots
show the same: boots, the kneeling referee and the pinned shoulders all rest
on the woven canvas, with the red/white/blue ropes and ties around them.
