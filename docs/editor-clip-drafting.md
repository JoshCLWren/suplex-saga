# Draft a move from a reference clip

**Josh:** Open an existing move or create a draft, then choose **Reference clip**. Attach a short GIF, WebM or ordinary MP4/MOV (one video track, under 24 MiB). Drop also works inside the reference pane. Editor and clip share a normalized clock: the beginning and end of the move line up with the beginning and end of the reference. Scrub, use the editor's Play button, or step the clip's own frames. With no authored timeline yet, use the **Reference preview frame** slider or the previous/next frame buttons to inspect the clip without inventing move keys. When a move has positive duration the clip follows the shared timeline automatically. Adjust the move timing if its absolute duration should match the clip. Only your move goes into game JSON. Your clip stays in this browser/device unless you export and share it. An embedded private page may restrict browser storage: a save error is reported, not treated as success.

**Request:** Click **Export draft request**, then give the downloaded JSON file to the authorized agent privately.
It includes the original media bytes, editable starting move and request identity. A move has one active clip and one
return slot. Replacing the clip or making another request for that clip asks for confirmation; **Keep existing**
preserves the old bytes and request, while confirming makes the older return stale. A structurally editable Draft
with rule failures can be a starting move, but its returned correction must pass the strict move checker. No external
inference service is called. A future hosted adapter can implement `ClipStore`; it must enforce the private page's
access rules before making media available to a worker.

**Agent:** Work only from media supplied for this request. Follow the current guide in `docs/move-file.md` and `moves/move.schema.json`. Do not upload the clip elsewhere. From the repository root:

```sh
node tools/moves/clip-request.mjs unpack ~/Downloads/example.clip-request.json ./clip-job
cd clip-job
MEDIA=$(node -p "require('./request.json').media")
MOVE=$(node -p "require('./request.json').moveId")
mkdir frames
ffprobe -v error -select_streams v:0 -show_entries frame=best_effort_timestamp_time -of csv=p=0 "$MEDIA" > times.csv
ffmpeg -v error -i "$MEDIA" -map 0:v:0 -fps_mode passthrough frames/%05d.png
```

Match `frames/00001.png` to the first frame timestamp; subtract the first action time. Do not assume 30 fps. Watch the complete motion, then examine both men at setup, anticipation, contact, carry/apex, impact and recovery. Record seconds, supports, grips, which limbs are independently posed, the landing order and the final stances. Note anything the camera hides rather than guessing that a collision or hand contact is correct. If the clip has irrelevant lead-in, map only the action into the move and tell Josh.

For a blind first pass, provide the starting Draft, guide/schema and frames with timestamps. Name the visible key
moments and estimate depth/body anchors from the camera, explicitly marking inferred offsets, hidden hands and
uncertain contact. Only author outcomes the reference shows; a checker pass establishes valid data, not visual
accuracy. In the synthetic local roundtrip a blind Draft captured the main action but contact depth and recoil
differed from its reference, so compare the returned result in a second view before polishing.

Edit **the existing file named by `$MOVE`** in the job, not any shipped move. Preserve its ID, status draft, game units, axes and valid rules. Populate the poses that the reference substantiates. Preserve unrelated existing outcomes; do not invent a miss or block from a hit-only reference. Record relevant size limitations. Open the draft in the editor with this reference and compare frame by frame, in more than one 3D view. Watch transitions between keys, planted feet, grips and both endings. Correct them and run:

```sh
cd ..
MOVE=$(node -p "require('./clip-job/request.json').moveId")
pnpm move:check "clip-job/$MOVE.json"
node tools/moves/clip-request.mjs pack ./clip-job ./clip-result.json
```

Return `clip-result.json` privately, with a note on anything unverified. **Josh:** open the move on the device holding the request, then **Reference clip → Import agent draft**. A stale request, changed clip, wrong move, invalid schema or non-draft is refused. Import is undoable; no automatic Ready or publication occurs.

## Local agent inbox (no manual sharing on the same computer)

When using `pnpm editor` on **localhost**, **Queue for local agent** writes the exact packet privately on that computer. It does not start a paid model or send media to a service. The agent receives its own request ID, not unrestricted web access to an inbox listing. If Josh has a hosted private page instead, use the explicit export/import exchange above until a private hosted store is wired.

Using the request ID displayed by the editor:

```sh
JOB="$HOME/.local/share/suplex-saga/clip-jobs/<request-id>"
node tools/moves/clip-request.mjs unpack "$JOB/request.json" "$JOB/work"
# Follow the frame extraction and posing recipe above; leave the move a draft.
MOVE=$(node -p "require(process.argv[1]).moveId" "$JOB/work/request.json")
pnpm move:check "$JOB/work/$MOVE.json"
node tools/moves/clip-request.mjs pack "$JOB/work" "$JOB/result.json"
```

Josh chooses **Load local result**. With no matching request for the active clip it says “No matching request for
this reference.” With a matching local request, a server response of 202 says “No returned draft yet.” Once the
agent publishes the result, the button loads it only if the request, clip, move ID and validated Draft all match.
It never replaces the active move on its own.
