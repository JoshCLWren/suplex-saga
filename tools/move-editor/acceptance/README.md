# Editor-to-game acceptance (reference bodies)

Run after timeline/saving, creation and game loader branches are all integrated. Requires a Chromium browser and the project's pinned Three.js and Playwright dev dependencies.
In one terminal: `pnpm editor`.
In a second:

```sh
mkdir -p /tmp/move-editor-acceptance
CHROMIUM_PATH=/path/to/chromium node tools/move-editor/acceptance/browser.mjs /tmp/move-editor-acceptance
pnpm exec esbuild tools/move-editor/acceptance/check-playback.ts --bundle --platform=node --format=esm --outfile=/tmp/move-editor-acceptance/check-playback.mjs
node /tmp/move-editor-acceptance/check-playback.mjs /tmp/move-editor-acceptance/polished.json /tmp/move-editor-acceptance/created.json
```

If Playwright's standard Chromium is already installed, omit CHROMIUM_PATH. The browser traffic mocks GLTF loading, using differently sized synthetic Three.js rigs. Outputs are actual downloaded files, checked by the same catalogue and file poser as matches. This is not an actual match or a visual approval of real wrestling.
On Josh computer with assets, additionally launch the real editor, load two different roster pairs, repeat edits, Ready and downloads; use the game's Import button to import both downloaded files, encounter a match in which the moves are available, select each, and watch the real attack and receiver through each outcome. Test with small/huge swapped and a reference-sized pair. Check contact, pinning, feet, clipping, framing and on-screen control readability. Watch a complete 390×844 match before release. The hosted store adapter and private page need a local host/publisher.

For authored weapon props, run the stand-alone browser regression (it starts and stops its own server):

```sh
CHROMIUM_PATH=/path/to/chromium node tools/move-editor/acceptance/props-browser.mjs
```

The test imports two validated Ready move files through the match catalogue and renders the actual match pair canvas using the same reference rigs. Only the authored prop differs. Pixel comparisons cover hit/miss/block, before/during/after each named prop span and rewind. The shared low-poly shapes are unchanged from the editor. This checks render plumbing, not real roster animation quality.

The compact workspace regression runs at the end of `browser.mjs`. It requires the move, roster, key, drag mode, quick poses, undo and timeline controls to remain visible at 1280×800 and 390×844 with no page scroll. Views, Fine pose, Scene and Files / steps open as native disclosures; Tab reaches their controls and Escape closes them without resizing the two viewports. Fine pose shows when blend is active; Scene indicates clipping count/off, G for ghosts and R for hidden ring. History, manual impact/delete, drafts and import are in Files / steps. Ready, New move and Export stay on the main toolbar.

With the editor server running, verify clip/request replacement safeguards with synthetic local GIFs:

```sh
CHROMIUM_PATH=/path/to/chromium node tools/move-editor/acceptance/clip-replacement.mjs
```

The test uses isolated browser storage and intercepts the local queue POST. It verifies canceled replacements preserve clip bytes and the active return ID; confirmed changes reject the older result, while the latest draft can be imported and survives reload. No agent or external service receives a clip.


Run `CHROMIUM_PATH=/path/to/chromium node tools/move-editor/acceptance/retime-save.mjs /tmp/editor-retime-save` with the editor server running to verify discrete keyboard retiming, dense timeline nearest-key snap, preserved revisions and actual pending-write beforeunload confirmation. The test uses isolated storage, temporarily holds an IndexedDB write transaction, and dismisses the real browser reload prompt before releasing the write. It never deletes a saved revision.


Run `CHROMIUM_PATH=/path/to/chromium node tools/move-editor/acceptance/save-failure.mjs /tmp/editor-save-failure` with the editor server running. It injects real local version-store write failures in disposable browser storage: an unsaved snapshot remains recoverable after switching moves, even after successful other saves, reload prompts until retry/discard, and a successful later baseline clears the recovered failure. Older uncovered versions remain downloadable, without replacing newer edits. The test confirms explicit discard rather than silently deleting a version.


Run `CHROMIUM_PATH=/path/to/chromium node tools/move-editor/acceptance/key-metadata.mjs /tmp/key-metadata-proof` with the editor server running. This verifies referenced step rename and incoming easing, invalid duplicate refusal, one saved revision and Undo, exact reload, mobile controls and unsent same-key fields surviving retime.

With the editor server running, check an existing unposed draft using
`CHROMIUM_PATH=/path/to/chromium node tools/move-editor/acceptance/start-empty-hit.mjs`.
The reference-browser regression chooses an empty bundled ID when available, starts it from one source pose,
checks cancellation and Undo, then reloads the saved pose on a phone-size viewport, adds a step and impact,
and verifies strict Draft export and Ready refusal. It does not publish the move or assume catalogue entries
must remain empty forever.

With the editor server running, `CHROMIUM_PATH=/path/to/chromium node tools/move-editor/acceptance/open-json-backup.mjs`
verifies actual delayed Open JSON races, stale errors, same-file retry, a saved invalid Draft reopened after reload,
strict Export and Ready refusal, and exact backup download/reopen without a history write. The browser uses disposable local storage.

Run `CHROMIUM_PATH=/path/to/chromium node tools/move-editor/acceptance/stale-editor-tabs.mjs /tmp/editor-stale-tabs` with the editor running. Two tabs share disposable IndexedDB; the test confirms atomic revision conflicts, exact recovery download, fresh reopen, cached stale Ready refusal, distinct move independence, simultaneous same-ID writers and recovery from an unreadable raw head. Ready requests are intercepted, not sent to a real release inbox.

Run `CHROMIUM_PATH=/path/to/chromium node tools/move-editor/acceptance/model-size-correction.mjs` with the editor
server running. It uses two differently scaled reference rigs and checks that Auto detects their sizes, correction
follows a roster ID between slots (including both slots using the same model), survives reload, and resets durably.
Actual roster model packs and the visual surface/contact result still need the local check in
`docs/editor-local-checks.md`.
