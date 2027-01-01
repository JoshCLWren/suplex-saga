# Guard elbow check on the solved skeleton (#1022, PR #1024)

Advisory only. No pose, default, move or release gate changed. The pictures are generated proof and are not committed (see [the archive rule](../ARCHIVE.md)); they are shared on the PR and in the conversation.

## Method
`pnpm guard:check [--out report.json] [model-id ...]` loads the real source-quality GLBs (Kojiro Sakamoto, Tane Whakatau, Lazaro Echevarria), poses each with the game's `Poser` and the named frames below, reads the **solved world positions** of pelvis, neck and both shoulders, elbows and wrists, and measures each elbow in a torso frame built from those joints (up: pelvis to neck; right: left shoulder to right shoulder; forward: up x right). The approved envelope is solved per model from `idle` and its four breathing frames.

Unknown is never a pass. A missing or non-finite joint, shoulders or spine collapsed to a point, a spine and shoulder line within 30 degrees of parallel, a collapsed arm bone, or no solvable approved guard all give `unknown` with the reason. All 57 readings here are known.

## Frames and context
Neutral (judged): `idle`, `breath-0..3`, `stand`, `exhausted`, `tired-inhale`, `tired-exhale`, and the two fixtures `fixture-chicken-wing` and `fixture-normal-guard`. Recovery (measured, allowed): the get-up foot plant and crouch, `getup_foot` and `getup_crouch`, which are a lunge and a crouch on the way to a guard. `getup_roll`, `getup_elbow`, `getup_knee`, `getup_hands_knees` and `getup_face_push` are intermediate phases, not guards: measured and allowed (context `unknown`). `fixture-raised-on-purpose` is a strike: allowed.

The get-up frames are not on `main`. They come from the Muse branch of #1007 (`muse/grounded-getup-899` at 6987eef). To include them, check that branch out beside this one, copy its `src/systems/paperDoll.ts`, `src/scenes/three/stills.ts` and `src/scenes/three/gymSheetFrames.ts` over this tree in a scratch copy and run the command. Without them the tool reports only the frames that exist. Receipt: [receipt.json](receipt.json) (this combined run).

## Results (3 models, 19 frames each)
30 pass, 24 allowed, 3 fail, 0 unknown. (The get-up endpoints were first classed neutral and failed; they are now `recovery`, see below.)

| Frame | Kojiro | Tane | Lazaro |
|---|---|---|---|
| idle, breath, stand, exhausted, tired | pass | pass | pass |
| fixture-normal-guard | pass | pass | pass |
| fixture-chicken-wing | fail, right elbow up 0.10 (approved -1.07..-0.85) | fail, right elbow up 0.13 | fail, right spread 2.53 (approved 1.26..1.53) |
| getup_foot (recovery) | allowed (left elbow forward 0.82; approved -0.18..0.23) | allowed | allowed |
| getup_crouch (recovery) | allowed (left elbow forward 0.79) | allowed | allowed |
| fixture-raised-on-purpose (strike) | allowed | allowed | allowed |

Elbow forward and up are in upper-arm lengths from the shoulder; spread is in half shoulder widths from the midline.

## What it means
- The deliberate chicken-wing fixture fails on every real model, with the elbows near shoulder height and about 2.2 to 2.5 half shoulder widths out, against 1.3 to 1.4 in the approved guard. The normal control passes.
- The get-up foot plant and crouch differ from the guard on **forward** placement only (about 0.8 against -0.18..0.23), not on height or spread. In the render they are a lunge and a crouch with the lead hand reaching toward the mat or knee, so they carry the `recovery` context: measured and reported, not judged. The first standing frame after them is the guard and is judged like idle.
- `exhausted` **passes** on the solved skeleton (left elbow forward 0.18 against the approved 0.23 limit). The earlier direction-only check in `guardValidator.ts` reported it outside the reference (0.46): the requested directions overstated how far the poser actually tips that torso. The solved reading supersedes that earlier finding.
- Lazaro's envelope is wider on spread (1.26 to 1.53) than Kojiro's or Tane's, as his own idle is. Each model is judged against its own approved guard.

## Not shown
Rendered proof covers idle, the normal fixture, the chicken-wing fixture and the two get-up endpoints, at one camera angle. It does not show the phases between, a phone-size match, or Josh's visual approval. The slack is the same 0.1 as the direction-only check.
