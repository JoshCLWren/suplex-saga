# Editor import and saved-version recovery

Follow-up to the December 29 11:06 Freebuff import review (the temporary report is not in this tree), integration
base `91fd555e`. Later repairs are also recorded in [HANDOFF.md](../HANDOFF.md).

- **Finding 1 reproduced and fixed.** In a fresh reference Chromium editor, importing a new ID without editing left zero matching options after reload. An explicit import now enters immutable history immediately; an imported replacement with the same ID is appended rather than silently restoring the older file on reload. Ready status is preserved.
- **Finding 2 reproduced and fixed.** Picking a replacement file at the identical path retained “First import” and the hidden input held the original fakepath. Clearing the input after success or failure permits reimport; the changed file was then displayed and saved.
- **Finding 5 reproduced and fixed.** Inserted a damaged newest IndexedDB record for body_slam. Before, reload showed zero handles; importing a valid copy and dragging gave “Not saved: Error: Save aborted.” After, the older readable record opens, the picker lists the damaged revision explicitly as unreadable (preserved), subsequent saves work, and older readable history can be restored and reloaded. No damaged data is erased. A local-only ID with no readable file reports that a valid import is needed for recovery. Explicit bundled-file selection still preserves history.
- **Finding 3, reference clip/request replacement:** not changed in this original lane. The later #626 reference
  desk repair makes replacement of the one active clip/request explicit: cancel keeps the clip and pending request;
  confirming makes old returns stale. Do not bypass the identity checks. See [reference clip drafting](editor-clip-drafting.md).
- **Finding 4, history storage:** unbounded snapshots are a real cost; reject automatic pruning because Josh
  requires every version. Later timeline work ignores keyboard repeats, and failed-save recovery can retry or
  export the unsaved snapshot without deleting saved versions.
- **Finding 6, game catalogue:** stored imports shadow the bundled entry by design, including Drafts hidden from
  matches. The later game import recovery landed **Remove / Restore** in `src/ui/importMoves.ts`: it removes the
  active import, restores the preceding imported version or reveals the bundle if history is empty. A unique import
  disappears when its history is exhausted. Replacements require consent, stale tabs refuse destructive writes, and
  unreadable storage has an explicit backup/reset path. Visibility and Ready rules are unchanged.
- Closed IndexedDB connections are reopened after browser close/versionchange. History still belongs to the browser origin; accessing another hostname/port is a separate store. Explicit imports now preserve an Undo entry rather than clearing it.

Evidence: actual editor reference-rig browser repro, dedicated acceptance regression, source-resolver regression and full local repo check with the cached test assets. These are not physical-phone or real-roster model tests.
