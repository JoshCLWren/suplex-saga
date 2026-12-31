# Move trees: reuse the pose, not the copy

This is an optional **authoring** format, not a new animation engine or a new gameplay file format. The game, existing editor and deployed catalogue still read the strict explicit [format 1 Move](move-file.md) under `moves/`. The compiler has no Three.js, Chromium, network, current character or RNG dependency. It expands references and runs the same existing `readMove` checker, not a second interpretation of the game.

## Why this exists

The editor's existing Pose library indexes keys from live move documents. Its Join/Assemble feature copies ranges, remaps named keys/contacts and adds an authored join duration. That is useful for exploring, but once saved each copy is independent. Editing the original pose does not update those copies. A move tree instead names reusable untimed pair postures and ordered reusable timeline segments. Its hit/miss/blocked results reference shared prefixes and then diverge. A change to a base posture propagates only to explicit descendants when compiled.

These ideas borrow patterns, **not file-format compatibility**, from:

- [Khronos glTF 2.0 animation](https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html#animations): separate keyframe time, value, and interpolation; ordered, strictly increasing times. glTF does not define wrestling gameplay, outcome branches, world/body targets or hold logic.
- [OpenUSD introduction: composition and inheritance](https://openusd.org/25.05/intro.html): reusable named source content with non-destructive inherited overrides. We deliberately use one explicit parent and no layer-strength conflict rules.
- [RFC 6902 JSON Patch](https://www.rfc-editor.org/rfc/rfc6902#section-4.3): replacement has explicit intent instead of recursive object guessing. Our partial body fields are typed whole-value replacements, not generic JSON Patch paths.

## Documents

- `move-tree/1`: the existing move metadata (ID, name, category, status, rules, sizeOverrides), named `poses`, named `segments`, and existing result metadata with `timeline` instead of `poses`. [Generated tree schema](../move-trees/tree.schema.json).
- `move-library/1`: a collection of named `poses` and `segments` that can be shared across trees. [Generated library schema](../move-trees/library.schema.json).
- Pose IDs and segment IDs are distinct namespaces. Within each namespace they are unique across the tree and every explicitly supplied library. There is no implicit import path lookup, library order precedence, last-write-wins or network reference. A missing or duplicate definition is an error, even for unused definitions.
- Base pose row: `{ "kind": "pose", "id": "guard_pair", "attacker": { ... }, "defender": { ... } }` uses two complete existing typed Man values.
- Derived row: `{ "kind": "inherit", "id": "guard_pair_turned", "base": "guard_pair", "attacker": { "facing": 45 } }`. Omitted body fields inherit. You may replace any complete named field such as `hips`, `head`, `leftHand` or `rightFoot`. An entire hand includes its target, shape, palm and elbow. Do not supply a partial hand or target union: replace its whole value. This prevents stale fields from a different target kind or contradictory inherited grip. No new duplicate body-field schema is maintained; the author schema uses the game's canonical typed fields.
- Timeline key: `{ "kind": "key", "id": "start", "seconds": 0, "ease": "steady", "pose": "guard_pair" }`. A named posture has no time; different keys can reuse it.
- Segment: `{ "id": "entry", "timeline": [ ... ] }`. Its ordered entries may be keys or other segment references. Include via `{ "kind": "segment", "ref": "entry", "offset": 0.3, "prefix": "second" }`. Offset (default zero) adds seconds exactly as numeric addition, not duration scaling. Prefix (optional) explicitly changes resulting key IDs to `second_start`, etc.; nested prefixes compose. A repeated segment must not create duplicate keys or non-increasing times. No automatic sorting, key insertion, interpolation changes, spatial transform, or seam repair.
- Each result explicitly supplies its existing final stances, impact, heldPose/optional heldLoopFrom, contacts and props. Their named keys are the **expanded** timeline IDs, including any prefix. Size overrides also target expanded result/key IDs. Nothing automatically renames your contact spans, releases a grip, changes a cost, or guesses transitions. Add an explicit bridge segment with its own key IDs/times where necessary. Later assisted sequencing can propose explicit bridges and validate their boundaries; the compiler must not silently invent them.

This representation maps directly to future SQLite rows: library ID and stable pose/segment IDs, parent reference, ordered timeline index, explicit target reference, result ID and metadata. Store one author source plus resolved export, not individually edited copies of both.

## First working example

The existing approved Camel Clutch remains unchanged in `moves/camel_clutch.json`. The separate [example tree](../move-trees/examples/camel_clutch.tree.json) and [example library](../move-trees/examples/camel_clutch.library.json) are an independently checkable demonstration, **not the live source**. The all-outcome start segment is reused inside the hit/block entry segment, and local pose inheritance has nine sparse variations. Exact same 13 timeline keys, rules, named impact, contact, hold, wrench loop and release after expansion. Author docs total 11,087 bytes versus 41,022 bytes for current expanded Move, approximately 73% smaller with its whitespace unchanged. The parity regression will fail if the existing example is independently redesigned; revise the author example intentionally in that case, not on each edit. Do not interpret it as duplicated live move registration.

From repository root:

```sh
pnpm move:tree check move-trees/examples/camel_clutch.tree.json move-trees/examples/camel_clutch.library.json
pnpm move:tree verify move-trees/examples/camel_clutch.tree.json moves/camel_clutch.json move-trees/examples/camel_clutch.library.json
pnpm -s move:tree compile move-trees/examples/camel_clutch.tree.json move-trees/examples/camel_clutch.library.json > /tmp/camel_clutch.json
pnpm move:check /tmp/camel_clutch.json
```

Use a scratch output outside `moves/` first. The compiler writes JSON to standard output only, never alters a move, schema or author file itself. `verify` rejects semantic drift (ignores object member order, preserves arrays/order/numbers). One-time compilation is deterministic for the same parsed input and libraries. To regenerate author schemas after the shared schema changes:

```sh
pnpm -s move:tree schema tree > move-trees/tree.schema.json
pnpm -s move:tree schema library > move-trees/library.schema.json
```

Tests compare both published schemas with the typed definitions. The game schema is unchanged in this slice. The CLI expects ordinary JSON documents with unique object property names, parsed by the same JSON.parse convention as existing moves. Duplicate definition and timeline IDs, cycles, unknown fields, missing references, out-of-range and non-increasing time, broken impact/contact/hold/size references fail before any rendering. Cycles and nested expansion have bounded recursion (64 definition levels, independent of lookup/cache order) and a 10,000-key expansion ceiling per timeline. All library definitions are checked, so a broken unused definition cannot hide. A fresh resolved output has independent editable key objects even when they reference the same author-time definition.

## What a valid tree proves - and what it doesn't

A successful compile is fast structural and existing semantic validity, not animation physics. This example's already-bundled CLI cold process check took median 65 ms (12 runs, 59.8–82.1 ms including Node startup in the cloud workspace; not a browser or device benchmark). A compiler cannot establish floor support, palm grip contact, actual limb clipping, ring clearance or believable transitions across different rigs by inspecting target numbers alone. Run the existing `move:check`, deterministic sampled diagnostics (`move:clips`, `move:strip --reference`/scaled-reference), real-model geometry and actual frame/continuous visual review. #617/#622 track better physical diagnostics; a successful check cannot be called a visual pass. A bad seam is not automatically corrected by expanding authored references.

The browser integration can call pure `readMoveTree(parsedTree, parsedLibraries)` from `tools/moves/treeCompile.ts`. Safe first step: explicitly compile/export the existing resolved Move for the editor, display errors and source references; never pretend editing a resolved copied pose edits its shared source. Explicitly choose whether an edit changes a library base or adds a child override. For a future tree-owned move, make the tree/libraries authoritative and automatically verify compiled checked-in runtime data for drift; don't silently migrate the 95 existing move documents or allow independent manual dual edits. This first slice changes no actual Ready files, runtime imports, movement rules, art, rendering or editor UI.

## Portable core boundary

The reference graph and ordered timeline expansion are domain-neutral in [tools/choreography](../tools/choreography/README.md). The wrestling adapter still owns the typed body fields, inheritance and full Move validation. A non-wrestling solo turn with prop cues exercises the same core; actual choreography physics remains a distinct layer.

The foundation integration also adds optional measured wrist articulation to the
canonical body definition; the published author schemas are regenerated from it.
Existing v1 move bytes are unchanged. The live editor's Files / steps → Move trees
inspector resolves a source and explicitly supplied libraries, then opens a
detached Draft without editing the source. Source-preserving edit-back and
physical report presentation are separate follow-ups.

### Source map and whole-operation budget

```sh
pnpm -s move:tree source-map move-trees/examples/camel_clutch.tree.json move-trees/examples/camel_clutch.library.json > /tmp/camel-sources.json
```

This prints a sidecar, never a new move format. Each resolved key identifies its result, final key ID and seconds, original source key/pose/local seconds, and ordered inclusion occurrences (containing section or root, zero-based entry ordinal, included definition, explicit offset/prefix). Repeated sections therefore retain distinct occurrence paths even when they refer to a single source pose. The definition table identifies tree or explicit zero-based library document index, with separate pose/segment namespaces. For each actor/body field the map names the last explicit definition that provided that entire atomic field, including whole hand values. These are authored source identities, not geometry or runtime values. Source editing must pin/verify the input revision: ordinals are valid for these exact source documents, not persistent across arbitrary edits.

The additive `readMoveTreeWithProvenance(tree, libraries, limits?)` API returns the existing checked Move plus this sidecar, or the same problem form. The old `readMoveTree` result and existing `compile` output remain unchanged. Every operation shares a deterministic total budget across both graphs, including unused libraries, nested materializations and all outcomes: default 10,000 definitions, 50,000 inspected timeline entries and 50,000 expanded key materializations. A key copied through an inclusion is charged again; repeated cached references do not hide this work. The old per-timeline 10,000 keys and 64-definition dependency depth still apply. Invalid limits or exhausted budget return a failure, not partial data. These are counted work units, not a byte-exact memory bound, timing or physics guarantee; pathological JSON before schema parsing requires separate input-size controls.
The expanded-sidecar compiler's already-bundled cold-process check of the same Camel Clutch example took median 90 ms across ten runs (69–181 ms, concurrent cloud workload); the fixture used 12 definition, 14 entry and 16 materialization units. These measurements are illustrative, not a controlled performance comparison.
