# Move editor plan (December 29, approved)

Parent issue: #622. Pieces: #616 to #621. **This plan wins over any older doc or issue.**

**Done when:** the owner polishes one existing move and builds one new one, and both play in a match. Nothing is
handed over before then.

## Every move is one file

- One fully typed JSON file per move: poses, timing, impact moment, hit, miss and block versions, size overrides,
  hands and heads, ropes and weapons, name, cost, conditions, damage.
- The game loads every file in the moves folder at launch, and has an Import button. No move is hard-coded. (A web
  page cannot list a folder, so the build writes the list; nobody maintains it by hand.)
- One file works on every body: hands and feet reach for the real opponent. Small, medium and huge overrides where
  that is not enough (a little man lifting a giant). Size class is worked out from the model and can be corrected.
- The game poses the men from the file while it runs. This replaces playing clips baked by Blender.
- The older 2D-only moves become draft files, hidden from matches until posed. About two dozen moves stay playable.
- Blender moves from other agents are converted into move files.

Loose limbs and heads, the ones nobody posed, react with gravity and swing (owner, December 29).

## A file any model can edit

Owner: any LLM handed the spec must be able to tweak, fix and make moves, because it is that intuitive.

- Poses are written in plain body terms, not raw bone rotations: where the hips, hands and feet are, which way the
  chest and head face, and what each hand grips on the other man ("A's right arm under B's left thigh").
- Key poses have names and times ("lift", "apex", "impact"). Distances are in metres from named points.
- The schema describes every field in plain words. One short guide with worked examples is all a model needs.
- A checker says what is wrong in words ("at apex, B's head is 12 cm inside A's chest") and renders a picture strip
  of the move, so a model can see what it made.
- **Test:** a model that has never seen the project, given only the guide and schema, fixes a broken move and makes
  a new one. If it cannot, the format changes.

## The editor

- **From a clip** (owner, December 29): drop in a GIF or video; an agent drafts the move from its frames, and the clip
  plays beside the 3D view while the owner fixes poses (https://github.com/JoshCLWren/suplex-saga/issues/626).

- A private web link, made for a computer. Pick any two roster men.
- Drag a hand or foot and the whole limb follows. Feet and grips stay planted until unpinned. A fix blends into
  the frames around it. Move and turn handles, front, side and top views, undo.
- Head direction; open hand, fist or grip.
- Timeline: drag key poses to change speed, set the impact moment.
- In-game camera, ring and ropes, ghost poses, before and after, red highlight where bodies pass through.
- New moves from pieces of other moves (the separate move builder page is merged in, joins blended), a copy of a move, or a pose
  library. A rules form pre-filled from a similar move. Miss and block versions start as drafts.
- Autosaves drafts, keeps every version. "Ready" sends the move to Claude to put in the folder and release.

## Who builds what

| Order | Piece                                                             | Builder |
| ----- | ----------------------------------------------------------------- | ------- |
| 1     | The move file format, with examples                               | Claude  |
| 2     | Posing men from a file: limb reach, planted feet and grips, sizes | Claude  |
| 3     | Game loads the folder, Import button, converting today's moves    | Codex   |
| 4     | Posing tools, views, warnings, ropes and weapons                  | Dot     |
| 5     | Timeline, miss and block, new-move tools, rules form, saving      | duet    |
| 6     | Join it up, test on several body pairs, publish the link          | Claude  |

3, 4 and 5 run at the same time once 1 and 2 exist. No model reviews its own code. The open move editor pull
request is merged first, as the base.
