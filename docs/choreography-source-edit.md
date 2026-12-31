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
A host must compare and commit its persisted revision atomically, keep source histories and
forbid silently replacing a tree with flat JSON. Compilation success does not certify physical motion.

## Local source editor

In Files / steps → Move trees, validate the local tree and explicit libraries,
then open **Edit inherited source / saved trees**. Choose outcome, resolved key,
actor, and one of six scalar controls (facing, pitch, roll and the three hips
coordinates). The compiler's field owner is displayed. The default scope edits
only this occurrence. For a shared embedded definition, choose shared scope,
preview the list of actual changed outcome/key consumers, then apply explicitly.
A shared library is read-only; local overrides inherit from it instead.

This is the first source UI slice: the scalar phone slider edits author source;
normal canvas dragging, timeline, prop and size-pair changes are still for the
detached resolved copy, not automatic source edit-back. Reset the last source
transaction to restore its prior inheritance. Session undo is distinct from the
stored revision history.

Save source revisions separately in browser-local IndexedDB. Every save uses an
atomic compare-and-append against the last observed raw revision; an existing
unseen or newer revision is never overwritten. Reopen the latest saved tree by
ID without a source file upload; old revisions remain stored. The initial UI
does not yet browse every historical source revision. Explicitly export the tree
and selected library JSON separately; the detached editor's ordinary JSON
export remains the separate game format. Close/reopen warns before discarding
unsaved source edits. The game catalogue and source/runtime Ready files are
never changed by local source editing. Structural compilation is not an actual
model contact, collision or physical fit certificate.
