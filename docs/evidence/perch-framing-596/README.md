# Portrait turnbuckle staging (#596)

The ordinary phone match at the merged 69f7fad8 base reproduced the bug: at 390×844 the intentional larger portrait crop put the far posts outside the viewport. Tane climbed normally, then only part of his right side was visible while he waited UP TOP; Senton appeared afterward. No pose or rules were changed in the correction.

The support camera widens only while an active visible wrestler is up top and no authored native pair is playing. Its horizontal and vertical fit uses the visible alpha bounds of the 3D-model support cells, cached after first use, including the climb destination before motion begins. The actual padded far corner top is now projected from the same ring model/trim parameters that generated the unchanged ring art. The transparent cell origin is not treated as the sole: actual alpha bottom meets that top. Native dive uses that same projected pad anchor; the existing native pair camera owns the shot when the authored move starts. Normal standing camera is unchanged (1.0 zoom), other formats retain their existing framing.

## Actual browser evidence

[Both sides, same real Kojiro/Tane/Darius and 390×844 viewport](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/perch-framing-596/both-edges.jpg). This is a **controlled staging fixture** after ordinary title, character selection, gym booking and bell: set a downed target (no health or model change), hold the automatic next turn, and invoke the same legal Climb choice and Top Rope Splash action through the game's menu handler. Before frames temporarily suppress only the added perch override at the same grounded world coordinates, not a separate painted mock-up. The earlier unmodified ordinary match also reproduced right-side crop; a whole ordinary source-checkpoint replay completed and returned to the gym with zero JS/HTTP errors, though the rival did not choose a dive in that replay. No fixture is represented as a natural full match.

- Right Tane: old camera 1.0, fixed 0.694525. Pad world x=401.39745, y=355.05777; support origin y=358.57966, actual bottom y=355.05777. Legal Top Rope Splash hit 17 damage. Full start and landing visible.
- Left Kojiro: old camera 1.0, fixed 0.729179. Pad world x=-11.39745, y=355.05777; support origin y=358.27072, actual bottom y=355.05777. Legal Top Rope Splash hit 22 damage. Full start and landing visible.
- Both cases: no page errors or failed HTTP responses, real source-quality models, referee and mat visible. Full native dive animation ran; software browser captured the start and impact/landing rather than an exact intermediate authored flight key in the final run. Earlier camera-only fixture sampled a visible in-flight key at 611.65ms.
- The existing overhead support frame still has raised arms and wide-separated feet; this patch aligns its actual lowest pixel to the projected pad but does not replace that underlying pose with a new climbing/crouching animation. The real authored dive starts crouched at the pad, untouched.

Checks: 34 targeted geometry, viewport and pair-fit tests; full `pnpm check` 1,050 tests in 187 suites and build passed on final code. No asset regeneration, gameplay change, merge or deployment.

Model: gpt-6.2-astra
