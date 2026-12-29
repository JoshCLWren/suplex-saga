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
On the owner computer with assets, additionally launch the real editor, load two different roster pairs, repeat edits, Ready and downloads; use the game's Import button to import both downloaded files, encounter a match in which the moves are available, select each, and watch the real attack and receiver through each outcome. Test with small/huge swapped and a reference-sized pair. Check contact, pinning, feet, clipping, framing and on-screen control readability. Watch a complete 390×844 match before release. The hosted store adapter and private page need a local host/publisher.
