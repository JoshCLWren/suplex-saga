# #593 script-derived modular face prototype (not runtime-ready)

Uses the existing 24-cell doll `faces.webp` (Git blob `8644c247233f27ae20e787696807fa872dcf90ce`) with a measured rig face frame. No new painting is used. The 3D rig remains common; `face_XX.png`, `eyes_XX.png` and `face_skin_XX.png` are swappable textures. A frontal region mask prevents whole-image eye and mouth duplication onto rear surfaces. Both exact #591 candidate assets (`painted_a.glb` blob `845687407dea1d70f087b163f3508f0ce1ff94ff`, `painted_b.glb` blob `1cb1309e561fd91ec9fadc68265c0ee5451bd525`) produced 73 outputs each, byte-for-byte identical. No original rig was edited.

Actual Blender 5.3 Workbench previews: 24 identities × 5 angles per rig (240 images), plus 4 × 5 views of A with only the existing Hair object hidden. The source and generated faces can be regenerated with the bake and preview scripts; generated proof sheets are retained separately in the development checkpoint.

Observed: all B faces retain broad expression/identity cues and have clean rear skin, without duplicate eyes behind ears. Hair-bearing A shows gross face/chin/back intersections from the existing opaque Hair mesh; disabling that object alone removes the artifacts. This is not an atlas fix. Face identity fidelity still has limitations: the shared skull geometry does not reproduce broad/narrow jaw shape, single scars on source cells 06 and 21 become bilateral, and the face/neck color boundary is obvious. There is no runtime integration, hair style selection, or independent visual approval yet.

Seven pure module tests pass; these do not prove visual readiness. Do not replace runtime faces with this prototype before fixing the identity limitations and reviewing actual front/side/back renders. #593 remains open.
