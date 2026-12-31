# Internal portable choreography API

Import `choreography/index.ts` from new activity adapters. This is the supported **internal** entry point, not a published package or SemVer contract. The existing direct module paths remain compatible so current wrestling tools and reviewed examples do not need migration.

## Current contract

| API                                                | Contract                                                                                                                                                                                                                            |
| -------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `resolveDefinitions`, `materializationBudget`      | Closed named-reference graph and deterministic work limits across a compile. The caller supplies typed payloads and inheritance semantics.                                                                                          |
| `compileSections`, `compileSectionsWithProvenance` | Ordered key/section inclusion, explicit time offset and prefix, separate payload, optional source occurrence identity. No implicit blending or contact remapping.                                                                   |
| `assembleTracks`, `requireAlignment`               | Explicit actor/channel ownership and independently timed typed values. Alignment is a stricter optional gate for consumers that only support shared key/easing boundaries. No channel resampling.                                   |
| `oneIntermediate`                                  | **Experimental:** tests at most one named authored helper using caller-owned entry/exit rules. No automatic animation generation or physical approval.                                                                              |
| `solveContacts`                                    | **Experimental:** finite bounded deterministic numerical search over caller-defined controls and anchor observations. Reports residuals, missing evidence, and unmet/unknown outcomes; not an existence proof or continuous solver. |

The first three are the basis for current authoring tools; preserve their input/output compatibility as we evolve the internal API. The last two may gain better contracts and search policies as real consumers appear; keep them explicitly named and version any breaking data change rather than silently reinterpret it.

### Time, frames, units, budgets

- Key time is finite seconds on the authored local timeline; section offsets add seconds. Prefixes namespace resolved key IDs. Easing is a consumer-defined typed value; the strict alignment utility requires stable primitive IDs. We have not standardized integer ticks or cross-track interpolation. Convert clocks explicitly in an adapter.
- Actor, channel, pose, section and contact identifiers are opaque strings supplied by a consumer. Provenance contains ordered inclusion occurrences and original key/pose/time; it identifies the exact current source snapshot, not a persistent array ordinal across edits. Do not use it to mutate a different revision.
- Coordinate frame and physical units are declared **by the adapter**. Contact anchors must share that frame and use the same distance units as tolerances and measured residuals. Control IDs, units, bounds and finite steps are explicit; the core cannot infer metres versus centimetres, world versus local space, handedness, anatomical axes or which body is a wrestler. An incompatible frame or unavailable required point is not a valid physical claim.
- Use an explicit shared materialization budget for a complete operation. Defaults are 10,000 definitions and 50,000 entries/key materializations each; per-timeline limits and depth are separate consumer inputs. These are deterministic counted work bounds, not memory or wall-clock guarantees. Contact search has separate evaluation/refinement limits and is per posed sample.

### Dependency boundary and adoption

`pnpm choreography:check` typechecks this entry and its transitive dependency closure in isolation (ES2022, no game types, DOM or Node ambient imports) and runs the public-boundary tests. The only declared host primitive beyond ES2022 is `structuredClone` (available in modern Node and browsers); author payloads must be cloneable. The normal `pnpm check` also runs this isolated typecheck plus the checked dependency graph test. TypeScript's file closure guards type-only dependencies; esbuild's neutral runtime bundle guards executed imports. Both are allowlisted to the current seven portable modules. This detects accidental dependency coupling; it is not a security sandbox.

The public entry intentionally re-exports existing portable implementation files rather than making copies or moving modules. New consumers import this one entry and provide their own typed pose/track payloads, frame and constraints; they do not import the wrestling Move schema, ring, model loaders, renderer or other adapter details. A real [non-wrestling scene-graph fixture](https://github.com/JoshCLWren/suplex-saga/pull/886) demonstrates the separation. The wrestling adapter remains in `tools/moves` and the runtime consumes existing explicit Move JSON. No game behavior changes by importing the public API.

If an independent package becomes worthwhile, relocate this reviewed dependency closure as one unit, retain compatibility re-exports at old paths and use the isolation tests as the extraction gate. A second real activity with useful requirements should drive future graph/schema/rig contracts. Do not move wrestling-specific semantics or claim rendered/continuous physics proof just to make a generic package look complete.
