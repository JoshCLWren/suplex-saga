# Scoped editable authoring source

The compiler sidecar identifies a resolved key and its explicit containment path.
`editSource(bundle, expectedRevision, edit)` accepts a typed whole-field
replacement on one actor; no string property paths or runtime patches.
The caller must keep `source` (tree plus explicit libraries) separately from
`explicit` (the ordinary Move JSON used at playback). Editing never modifies
the provided source or any shared library. Edited copies are Drafts.

Default occurrence scope clones only the named segment inclusion chain on the
selected outcome path. It adds a named inherited pose with the supplied field
replacement and redirects that single leaf. Existing definitions, entry names,
timings, unrelated occurrences, contacts, size overrides and outcome metadata
survive. The entire result is compiled and compared against the intended
single-key edit; unexpected differences or invalid Move semantics fail closed.

Explicit shared scope changes a named definition embedded in the editable tree.
The result includes every resolved key that changed, including inherited
consumers. A client should show that list before accepting the proposed edit.
External libraries remain read-only in this first slice; authors can import a
definition intentionally before shared editing.

Use sourceRevision to detect stale source snapshots. A reversible receipt records
the prior source and exact post-edit revision. Reset returns the prior inherited
source only when no later source edit would be erased; stale reset is rejected.
This is a pure in-memory optimistic revision contract, not persisted storage CAS.
A host must compare and commit that revision atomically, keep source histories
and forbid silently replacing a tree with flat JSON. It is not yet editor UI
or source edit-back on every timeline/prop operation, and compilation success
does not certify physical motion.
