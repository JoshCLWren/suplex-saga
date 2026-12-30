# Now

December 30 (Josh): **the playable, coherent and visually convincing 3D game comes first.**
The current product charter and foundation milestone are [#8](https://github.com/JoshCLWren/suplex-saga/issues/8).
Prioritize a believable source-quality OpenGame placeholder roster, real 3D ring and match people (including
referee and managers), good-looking basic strikes and a useful legal move selection, then a coherent phone
career/match loop. Do not confuse a green checker, a Draft or a successful deployment with visual acceptance.
Fix city encounters that contradict match eligibility or consequences; preserve purposeful scuffles and feuds.
Outfit controls must have actual visible effects or be unavailable until supported.

The move editor supports that goal; December 29 editor-first priority is superseded, not the typed-move format
or [editor plan](plan-move-editor.md). No new Blender moves, paint-over or hard-coded animations. Use typed
`moves/*.json` files, preserve existing owner-edited moves, and offer only complete, reviewed playable moves
(#618, #129). Do not mass-promote Drafts. Actual-model visual proof and a full 390×844 match matter.
The game is 3D only and phone-first. Fine posing in the editor is desktop-first; preserve phone-width loading,
viewing, scrubbing, export and local history support, without requiring comfortable phone posing.

[Game](https://suplex-saga.vercel.app/) · [Editor](https://suplex-saga.vercel.app/editor/).
Keep one static Vercel Hobby deployment project, no ComicPile impact or unnecessary preview deploys (#698).
Do not reduce visual quality to meet this constraint.

No model reviews code its own model wrote. Main coordinates and releases (`docs/agents/job-board.md`).
Josh decisions live in [decisions.md](decisions.md). Read [HANDOFF.md](../HANDOFF.md), treating its older receipts as history.
