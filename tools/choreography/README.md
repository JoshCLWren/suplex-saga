# Portable choreography reference core

The project currently compiles reusable wrestling moves, but two operations do not need wrestlers, a renderer or even a body schema:

- `resolveDefinitions(rows, namespace, maxDepth, resolveRow)` explicitly indexes a closed graph, rejects missing/duplicate/cyclic definitions, eagerly validates every definition, and bounds absolute dependency depth. The caller owns the payload and interprets inheritance.
- `compileSections(rows, resolvePayload, limits)` expands named local-time keys and nested reusable sections in authored order. References supply explicit offsets and key prefixes. The caller supplies a typed easing value, opaque payload, allowed seconds and key/depth limits. The output keeps identity/time separate from payload, checks finite increasing times and duplicate IDs, and does not alias expanded mutable payloads across keys. It does not synthesize a join.

These modules import only one another. They do not know attacker/defender, wrestling rules, named body parts, Three.js, a game result, or contact semantics. A small deterministic solo dance turn with ribbon markers exercises both operations in `tests/choreographyCore.test.ts`; it illustrates reuse of non-wrestling payloads, not rendered dance, verified balance or prop physics.

The existing wrestling adapter (`tools/moves/treeCompile.ts`) owns pose field inheritance, resolves its two-role payload, flattens timed keys into the canonical Move, and calls the existing Move 1 checker. `treeSpec.ts` remains a wrestling-specific schema derived from the existing body/rules schema. Its public `readMoveTree` API and authored JSON format do not change. Existing exact parity and editor/segment-stack integration tests continue to apply.

When another activity genuinely needs the common operation, build its adapter rather than extending the core with domain-specific fields. An authored speedbag, bat, or dance can share reference expansion while needing very different contacts/supports, props and validation. Geometry, world alignment, actor skeleton, phase transitions, simulation and hard/soft constraint policies are separate layers. Never treat syntactic expansion as proof of physically realizable choreography.

Deliberately deferred: stable integer time ticks across different sampling rates, independent asynchronous channel ownership/conflict resolution, full resolved source maps, total graph-wide resource budgets beyond current per-timeline and depth limits, marker synchronization and general-purpose rig/shape constraints. Each needs a concrete consumer and provisions for backward compatibility; this extraction does not promise that a wrestling compiler already serves arbitrary activities.
