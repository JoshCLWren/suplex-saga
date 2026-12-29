# Ready handoff (local editor)

Click **Ready** only when the move is ready to hand to the release coordinator. The editor checks all outcomes and move rules and saves the exact Ready version in its local version history. Only then does the loopback editor queue that immutable JSON for local release review. Its receipt is the full SHA-256 of the queued file (the status displays a short prefix; the status tooltip has the full receipt). **Queued** means the file is on this computer, not that Claude has run, approved, published or released it.

- The private inbox is `~/.local/share/suplex-saga/ready-moves/`; each `<receipt>.json` contains one game-format move with its own `id`, `status: "ready"` and all original content. The local server revalidates it with the same checker as the game. The directory and files are private. There is no remote endpoint, provider request, browser listing, automatic agent invocation, or write to the game's move folder.
- Reclicking Ready on the same saved content returns the same receipt without overwriting or creating another queue file. A changed Ready version receives a new receipt, so the earlier version remains available. Clicking Ready on an existing Ready file loaded into a new editor session takes a local version snapshot before submitting it; repeated clicks within that session reuse the successful save only while the observed version history is still current. A stale tab cannot queue Ready; reopen the move first. A newer edit after the click’s conditional save and freshness check does not erase the immutable receipt.
- Editing, Undo, restoring versions, reopening a file and importing do not queue anything. Existing queued snapshots are unchanged. A failed local save cannot queue; retry Ready after fixing the problem. A failed queue does not invalidate the locally saved Ready version.
- On the private hosted page or LAN access there is not yet a release adapter. Ready still saves the version, but says **Not sent. Export Ready JSON for release.** The editor never claims a remote handoff succeeded.

## Authorized local release worker

1. Take the receipt Josh selected from the inbox. Read it without modifying it; inspect its move ID and content. If there are multiple receipts for a move, do not guess which one Josh intends to publish.
2. Copy the selected JSON to a private staging directory with the filename matching its `id` (the queue's receipt name is deliberately content-addressed). Run `pnpm move:check /path/to/staging/<id>.json`, then review and test the move on the local real wrestlers.
3. The normal repository review and release process applies. This handoff does not approve its own output, push a branch, replace an existing `moves/*.json`, alter a version, or merge. Keep the original receipt intact.

## Verification

Run `pnpm check` (includes a real loopback test for strict rule checking, privacy guards, concurrent idempotence, and preservation). For browser verification, start the editor with a fresh separate temporary inbox so the test cannot create release tasks:

```sh
export SUPLEX_READY_INBOX="$(mktemp -d)"
PORT=8293 pnpm editor
# In a second shell, use the exact same temporary inbox path.
SUPLEX_READY_INBOX=/path/to/that/temp/dir EDITOR_URL=http://127.0.0.1:8293 \
  CHROMIUM_PATH=/path/to/chromium \
  node tools/move-editor/acceptance/ready-handoff.mjs /tmp/editor-ready-proof
```

The browser test uses reference rigs. It marks Ready, compares the saved inbox bytes to the exported game-format document, repeats Ready, undoes, edits, injects a failed IndexedDB transaction, retries, and reloads. It asserts both Ready receipts survive. It does not use real wrestler models or publish a release.
