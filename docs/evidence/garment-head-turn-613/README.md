# Kojiro/Tane garment deformation: focused diagnostic (#613)

Current game source: main 25e2db226cf28041312a11c5537208c094a59680 (#782). Owner reported warped right-side towel / singlet strap; separate neutral-pose worker owns the guard arms, feet and fingers. This is the independent garment diagnosis, not a change to production model files or a visual approval of the entire neutral stance.

The selected full-quality GLBs contain one skinned mesh/material each (Kojiro 125,944 vertices, Tane 142,721) and the same 52 named Mixamo aliases used by the poser. Both retain original texture/normal/ORM maps. The game's source-quality adapter documents aliasing names and wrapping the full original scene to +X without changing the embedded binary; no raw unadapted download was present for a new byte-by-byte comparison. The screenshots render the exact adapted GLBs in their bind/rest transform (only the whole holder is rotated to match the pose camera), the existing actual idle/portrait poser, and a diagnostic idle with the head counterturn mathematically undone. Same lighting, orthographic framing, and two mirrored front-quarter views. No assets modified for this diagnostic.

- [Kojiro](kojiro-sakamoto-sheet.jpg): towel in bind hangs reasonably straight. The current idle and selector make the neckline and hanging cloth kink on one side; undoing only the head counterturn reduces that twist.
- [Tane](tane-whakatau-sheet.jpg): green neckline has a relatively smooth contour in the original bind geometry. Current head counterturn makes the nearer neckline significantly S-shaped and pulls adjacent chest/strap skin. Undoing just that turn smooths the contour. Some stylized muscle/fabric shapes and a few texture details remain in bind itself.

The clothing is baked into the skin mesh, not separate wearable objects. Head-weighted vertices in the shoulder/neckline region have up to approximately 0.74 Head influence mixed with clavicle, spine and upper arm. The procedural Poser applies 0.4 × body yaw as an extra head counterturn: 24.8° idle (yaw 62), 30.4° source portrait (yaw 76). Thus a reasonable head gaze also torques source-authored garment weights. This explains why the deformation is worse in posed images even though the source-preserving adapter did not distort the binary.

## Real CPU skin diagnostic

Used Three 0.170.0 and production Poser on the actual selected GLB meshes. Texture references stripped only from temporary in-memory copies for this CPU (not visual) trial; original position/index/skin attributes and inverse bind matrices unchanged. Used getVertexPosition and matrixWorld to measure skinned world-space edge lengths before/after. Counted **triangle edge incidences**, not unique edges, with bind edge length >4mm and bind midpoint y 1.28–1.68m and 0.035<|lateral z|<0.29m (source +X facing, left is −Z). This region includes skin and garment, not a perfect semantic clothing segmentation. In this controlled trial the only altered parameter was the head-counterturn share; existing limb pose remained the same. The low/zero-strength samples undo the equivalent world-Y head rotation after pose application. Max full-mesh absolute stretched edge is about 2.01cm Kojiro, 1.83cm Tane; regional incidence counts expose broader asymmetric strain despite the modest maximum.

| Model and pose | Right >5mm stretch, .4 | Right >5mm stretch, .12 | Right >5mm compression, .4→.12 | Left >5mm stretch, .4→.12 |
| --- | ---: | ---: | ---: | ---: |
| Kojiro idle | 238 | 42 | 6→2 | 108→72 |
| Kojiro selector STAND | 316 | 40 | 28→6 | 198→60 |
| Tane idle | 362 | 10 | 6→0 | 128→58 |
| Tane selector STAND | 674 | 4 | 32→0 | 364→34 |

At zero share, right idle stretch counts are 42 Kojiro / 2 Tane; a .12 share is close while still giving 7.44° idle and 9.12° selector head glance. This is a pragmatic neutral-pose fix, not a general skinning repair or triangle self-intersection certificate. Head-turn poses outside neutral stance may still deform source garments; a proper distinct garment rig or carefully authored weight repair would require a separate validated source asset pipeline, not unconditional global weight reassignment or retopology.

Recommended implementation: neutral STAND/IDLE/BREATH (and neutral tired support) use a .12 gaze share, leave other authored/move-specific poses unchanged. Coordinate the existing neutral worker's single content-hashed source portrait/gym-sheet regen rather than producing competing cache manifests. Verify the final candidate on both real models from same angles and check actual selector/game. No body/texture deletion, geometry regeneration, or ordinary move changes; the current diagnostic proves mechanism, not yet candidate visual acceptance.


## Independent candidate comparison (before final PR receipt)

The separate neutral worker implemented the scoped .12 share as recommended, changed the neutral support posture/boots/fingers in the same lane, and regenerated source portraits and only neutral cache frames. I reran the CPU skin diagnostic using their stable candidate source (poses.ts SHA-256 08202e6f…, poser.ts 5b2cd200…, stills.ts 395eabab…). Right >5mm stretch incidence confirms Kojiro stand 316→40, idle 238→32; Tane stand 674→4, idle 362→2. World delta of Head orientation applied to bind-forward +X gives screen-facing x component +0.393 selector/+0.579 idle for both (the rival support sprite is mirrored); thus the gaze remains toward the opposing side rather than turned away.

The actual full-source GLB renders with the candidate Poser at identical old/new game and opposite quarter angles confirm the corrected neckline/towel, without changing geometry/texture:
- [Kojiro before/after neutral idle and selector from both sides](kojiro-sakamoto-candidate-comparison.jpg).
- [Tane before/after neutral idle and selector from both sides](tane-whakatau-candidate-comparison.jpg).

The actual worker 390×844 phone game standing screenshot also showed the same smoother garments, both source fighters and referee readable, nine initial menu options. Separate worker owns that gameplay/cache evidence and final release submission. This diagnostic did not write their source or bake duplicate assets, and did not perform a merge or deployment.


## Revised v2 after owner arm-posture feedback (December 31)

Josh rejected the first neutral arm posture because arms hung too straight as if the shoulders pointed inward. Actual source clavicles in bind/current were already strongly lateral (normalized |z| ~.91–.93); the impression was produced by the first candidate's near-vertical upper arms (~8° abduction, 19–22° elbow bend, hands 1–10cm below pelvis). The builder revised to modest open shoulders and elbow flex, preserving .12 watch and planted-foot path. Josh accepted that revised preview (“Looks great”). [Actual approved v2 front and side preview](neutral-v2-preview.jpg).

Independent actual-model CPU measurement at v2 shows clavicles remain predominantly outward (|z| .89–.92) with only a gentle 5° posterior turn, humeri 14–16° abducted, elbows 60–62° flexed, hands 16–26cm forward of chest and 2–13cm above pelvis. Head forward x remains +.393 selector, +.580 ring idle (mirrored opponent side). No new obvious shoulder/garment distortion in actual image. Source skin edge incidence >5mm right shoulder improved further from original .4 watch: Kojiro stand 316→20, idle 238→14; Tane stand 674→10, idle 362→6. No raw asset modifications by this diagnostic.

Measured forearm/chest capsule overlap is conservative but much lower than old high arm pose (Kojiro worst −73→−29mm, Tane −122→−67mm). Actual discrete nearest weighted skin samples (>0.55 requested bone influence, existing diagnostic) across hands/forearms vs chest/belly/hips show old right forearm/chest 1.3mm both models; the revised minimum across those checked regions is Kojiro 37.5mm and Tane 10.3mm (forearm/belly), with Tane chest 44mm and hip 23mm. These unsigned sampled distances plus actual visuals support that no new obvious arm/torso clipping was introduced; they are not a proof of triangle-level non-intersection.

Current source geometry remains fixed. Final cache/game proof and PR review are tracked on neutral lane #783. The earlier first-neutral before/after comparison above remains genuine evidence of the head/garment diagnosis but was not accepted as the final arm stance.
