# Actual perspective 3D training ring (issue 590)

The old runtime `ring_3d` was a green 560×420 canvas with flat parallel lines, not a
three-dimensional ring. This patch replaces it with a real Three.js training venue and ring,
projected once into three immutable aligned image layers. No painted ring fallback, new art
order, per-frame geometry render, or changed fighter/referee assets are involved.

## Geometry and stage alignment

The reproducible `tools/ring/render.entry.ts` builds actual perspective Three.js meshes:

- Raised 5.22×4.34×0.25 m training ring platform, padded light canvas, midnight-blue apron
  and reinforced edge/seams.
- Four steel cylindrical posts with padded bases and caps, red/blue rounded turnbuckle pads
  at every rope height, twelve cylindrical taut ropes (three per side at 0.5, 1.0, 1.5 m).
- A modest slate training-room floor, wall panels, structural beams, low benches and lights;
  physical materials and directional/hemisphere lighting. No old illustrated venue showing
  through the new ring.
- One perspective camera, aligned to the existing 560:420 art and the old logical indie mat
  positions 19–81% at centre and depth 76–93%. Projected far post top aligns to the named
  corner anchor within 0.004 of image width and 0.002 of image height; far upper rope within
  0.004 of logical y. Perspective makes the far side narrower than the near side. The existing
  390px portrait framing still crops the exterior near posts at idle; desktop shows all four
  and the existing widened pin camera brings the sides into phone view. No actor, gameplay
  world-coordinate, pin-camera or animation changes.

The same camera creates three 1120×840 PNGs: opaque venue/mat/platform and far/side ropes/posts,
transparent near rope layer, transparent near posts/pads. The existing stage puts far geometry
behind all actors (depth 0), front ropes at 1400 and near posts at 1401. Foreground ropes are
translucent (0.42 at idle, easing toward 0.10 while animating/ending), so they establish the real
near boundary without obscuring strikes, pins or Darius's count. All layers transform with the
same existing camera. The ring is a real 3D source scene with static projections in the current
hybrid stage, not a new continuously-rendering live ring engine.

Asset keys are lazily loaded on booking, reused across scene starts; scene images are freshly
created each battle. Missing layers fail closed rather than falling back to the old green canvas.
The non-ring brawl selector uses only its existing actual room/background, not a wrestling ring.
The intended first gym does not enable outside bouts; broader ringside, cage and alternate venue
visuals have not been newly accepted. No additional model, match rule or move data edits.

Rebuild the geometry images reproducibly:

```sh
node tools/ring/render.mjs
# or CHROME_BIN=/path/to/chromium node tools/ring/render.mjs
```

Every layer is written to `assets/3d/ring/` with a content hash, separate from traditional paintings and their WebP counterparts; inspect and update the ring asset manifest after generation.
All three together are under 200 KiB. No runtime extra WebGL context or legacy ring art requests.

## Actual game comparison and camera proof

The exact same source-quality Kojiro/Tane and Darius are shown in the old ring proof:
[before, 390×844 standing](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/darius-referee-standing.png), [before, actual count](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/darius-referee-count-slap.png).

**After, current actual game browser (not an empty-ring render):**

- [390×844 normal menu](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/real-ring-phone-standing.png), [counted cover](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/real-ring-phone-pin.png)
- [1280×800 normal menu](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/real-ring-desktop-standing.png), [counted cover](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/real-ring-desktop-pin.png)

The browser entered through ordinary title/new game/gym and booked the real source pair.
A bounded visual fixture then set the existing opponent down/tired and pressed the actual visible
PIN control; no timing/rule/camera changes and no full random career. The genuine referee
hand up/down three-count then raised-winner-arm sequence was observed in both viewports;
actual game result was Kojiro victory. All three characters were visible in the inspected
standing and pin frames. No old ring/ringside art request, missing asset or page error.

| Viewport | Cold first menu | Arena base / foreground depths | Near ropes during actual slap | Result |
| --- | ---: | --- | ---: | --- |
| 390×844 | 5.241 s | 0 / 1400 / 1401 | 0.10002 | Three-count victory |
| 1280×800 | 4.119 s | 0 / 1400 / 1401 | 0.10025 | Three-count victory |

The actual phone ring box was x19.695–370.305, y437.21–499; desktop x300.292–979.708,
y408.75–548.469. As the art aspect and match layout formulas are unchanged, ring positions,
actor resting spots, source assets, HUD and pin camera remain the existing gameplay path.
Physical phone GPU, a full natural match, and independent animation quality are not claimed in
this fixture. 40 focused tests across six files passed (geometry/projection, exact layer hashes,
scene layer lifecycle/pose visibility, brawl asset selection, existing repeat battle/referee,
gym and match rules), plus typecheck, lint, format, file size and game build. No merge/deploy.
