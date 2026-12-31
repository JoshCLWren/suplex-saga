# Executable non-wrestling choreography proof (#885)

A tiny dancer turns a quarter rotation at a fixed studio mark while swinging an independently timed ribbon handle. It is a real **headless Three.js scene-graph and mesh sample**, not a rendered dance or humanoid simulation. No game/wrestling runtime import, model or asset changes, new dependency, second compiler, solver, or public package.

## Run it

From repo root after the reviewed choreography tools (#881 exact 4205827aa4d810147bce57b03bbbe75d4222664d):

~~~sh
pnpm exec esbuild tools/choreography/examples/pivotCli.ts --bundle --platform=node --format=esm --outfile=/tmp/choreography-pivot.mjs
node /tmp/choreography-pivot.mjs > /tmp/choreography-pivot.json
pnpm exec vitest run tests/choreographyPortability.test.ts
~~~

The command emits full sample/provenance/solver receipts for one good and three deliberately bad variants. It exits nonzero if expected good/failure/unknown coverage is lost. [Compact observed receipt](../../../docs/evidence/choreography-portability-885/receipt.json) records every sample's status, root, contact residual, floor/swing and budget, plus representative raw anchors and the complete source provenance. No browser/network/WebGL/GPU needed.

## Exactly what is reused

- **pivotSource.ts:** activity-specific typed named pose and immutable section data, including an inherited quarter-pivot and a twice-reused finish segment. The shared resolveDefinitions, compileSectionsWithProvenance, and shared materialization budget resolve all poses and expand the timeline. The separate inclusion prefixes retain the same source key but distinct occurrence paths.
- A direct prepare→finish join is rejected by the domain adapter's declared heading/support check. Shared oneIntermediate chooses the **authored** forward quarter-pivot as an unchecked candidate; the reverse pivot fails both seam checks. This is a named helper, not generated choreography or a physical pass.
- Exactly five independently timed channels owned by arbitrary actors dancer_nova and ribbon_a17: heading, free-foot lift, arm height, ribbon angle, and grip offset. The existing assembleTracks enforces each actor/channel owner, validates timelines and preserves independent timing/source identity. The heading track carries actual expanded source provenance; others carry their authored fixture key IDs. They are intentionally not aligned on a wrestling pair timeline.
- **pivotProof.ts and pivotRig.ts:** actual Three.js NumberKeyframeTrack linear interpolants evaluate the independent channels. Actor, floor marker and prop are real Object3D nodes with world matrices, two actual BoxGeometry foot meshes and ribbon-handle geometry. The generic solveContacts evaluates actual world anchor points through a callback (metres), with two bounded horizontal root controls and two declared hard contacts. Reapply the returned controls before measuring mesh vertices; no scale, vertical root warp or prop correction. The ribbon grip is an intentional rigid attachment on the hand with an independently timed spin and explicit relative offset; this is not proof of unconstrained bilateral prop IK. Each sample starts from the same nominal root, so seek order cannot affect the solver result.
- Full sample grid is 30Hz plus **all** distinct independent source key times (59 instants /20 source-key times). Check actual sole-point distance to fixed floor marker (2mm tolerance), ribbon grip distance (2mm), minimum world Y of both foot meshes (no penetration within 1µm numeric tolerance), and free foot ≥5cm during commanded rotation. Unknown anchor observations remain unknown, never 0-distance passes. Actual sample status is failure for any measured unmet hard contact/floor/clearance; otherwise unknown if a required anchor is unavailable.

## Observed actual result

| variant | pass | fail | unknown | max planted sole residual | max grip residual |
|---|---:|---:|---:|---:|---:|
| good | 59 | 0 | 0 | 1.902mm | 0mm |
| short-reach (root bounds ±25mm) | 14 | 45 | 0 | 226.385mm | 0mm |
| slipping-grip (90mm independent offset) | 44 | 15 | 0 | 1.902mm | 90mm |
| missing-floor-anchor | 0 | 0 | 59 | null / unmeasured | 0mm measured |

Untreated nominal pivot max sole drift 260.768mm, reduced to 1.902mm by bounded solver. Free-foot clearance during commanded turn ≥119.999mm, floor min within numeric roundoff of zero. All heading-only key times pass in the slipping-grip variant, but an independent key at .73s and neighboring grid points fail; primary-track-only sampling would miss that error. Ribbon tip changes across 58 distinct sample locations. Solver max 65 evaluations in good, below explicit 150 limit; all variants deterministic under repeated/reversed seek. Shared expansion counts seven definitions, 32 inspected entries and 36 materialized keys. Six focused unit/integration tests pass, isolated strict typecheck (including CLI), lint and Prettier pass. Full repository hosted CI remains the release gate; this isolated proof intentionally contains only exact reviewed core sources.

## Honest reuse boundary

This proves reusable author tooling (reference graph, named segment expansion, provenance, actor/channel ownership, single authored helper selection, bounded numerical hard-contact solver) can work together **outside wrestling** using Three.js. The pure core has no game imports. The only new code is this tiny example adapter and tests.

It **does not** prove reusable humanoid rigging, balance, rigid-body dynamics, collision containment, whole-foot contact patch or friction, between-sample collision freedom, rendered dance quality, animation export, general time-continuous contact optimization, or general transition validity. The solver computes a separate bounded point correction at each sampled instant; no continuous corrected root trajectory is baked. The fixed-mark sole is a single pivot point, not the whole rotating sole patch. The ribbon grip is mechanically attached at a designated handle, not spatially solved from two free hands. The fixture-specific domain predicate checks its own heading/support, not wrestling's stance rules.

The current wrestling treeSpec/treeCompile adapter still owns attacker/defender, v1 outcome/gameplay/event schema and body poses. #858's transition planner still uses the wrestling Man/Role/ring/contact and editor interpolation semantics. #854 model/mesh checker still loads current roster/rigs. Those adapters cannot be called for an arbitrary scene as-is. The next useful generic extraction is explicit consumer-owned pose/anchor/geometry adapters and timeline contact scopes, plus trajectory-level validation/optimization and a second real consumer; do not expand the public product surface before that is necessary.
