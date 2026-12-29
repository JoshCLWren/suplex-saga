# Editor import and saved-version recovery

Follow-up to the December 29 11:06 editor import review (that temporary local report is no longer in the tree),
integration base `91fd555e`.

- **Finding 1 reproduced and fixed.** In a fresh reference Chromium editor, importing a new ID without editing left zero matching options after reload. An explicit import now enters immutable history immediately; an imported replacement with the same ID is appended rather than silently restoring the older file on reload. Ready status is preserved.
- **Finding 2 reproduced and fixed.** Picking a replacement file at the identical path retained “First import” and the hidden input held the original fakepath. Clearing the input after success or failure permits reimport; the changed file was then displayed and saved.
- **Finding 5 reproduced and fixed.** Inserted a damaged newest IndexedDB record for body_slam. Before, reload showed zero handles; importing a valid copy and dragging gave “Not saved: Error: Save aborted.” After, the older readable record opens, the picker lists the damaged revision explicitly as unreadable (preserved), subsequent saves work, and older readable history can be restored and reloaded. No damaged data is erased. A local-only ID with no readable file reports that a valid import is needed for recovery. Explicit bundled-file selection still preserves history.
- **Finding 3, reference clip/request replacement:** distinct reference desk workflow; source shows one record per ID. No change in this lane. Do not treat a prior request as the active request or bypass identity checks; a later change should preserve per-request attachment histories.
- **Finding 4, history storage:** unbounded snapshots are a real cost; reject automatic pruning because the owner requires every version. Coalescing keyboard gestures or a storage export facility can be considered separately without deleting saved versions.
- **Finding 6, game catalogue:** stored imports shadow the bundled entry by design, including drafts hidden from matches. A Remove / Restore control has since landed in `src/ui/importMoves.ts`; it pops the active import and restores the preceding imported version (or the bundled move when history is empty) without changing visibility or Ready semantics.
- Closed IndexedDB connections are reopened after browser close/versionchange. History still belongs to the browser origin; accessing another hostname/port is a separate store. Explicit imports now preserve an Undo entry rather than clearing it.

Evidence: actual editor reference-rig browser repro, dedicated acceptance regression, source-resolver regression and full local repo check with the cached test assets. These are not physical-phone or real-roster model tests.
