| CI checks formatting of new and already-tidy files (owner approved Dec 27) | #351 |

# Josh decisions

Every question put to Josh, newest first. Agents: ask with a multiple-choice questionnaire (the question tool, or
a numbered list of 2-4 options if your tool has none), then record the answer here in the same change.

## Waiting

| Asked  | Question | Options |
| ------ | -------- | ------- |
| (none) |          |         |

## Decided

**December 30 governing update:** playable, coherent, visually convincing 3D game first; supersedes the Dec 29 editor-first priority, not the typed JSON/editor workflow. Curate source-quality OpenGame placeholder pro wrestlers/fighters; use the same 3D asset system for referee/managers. Resolve overworld attack eligibility and match-result contradictions while preserving purposeful feuds/scuffles; no blanket ban was chosen. Outfit choices must visibly work; the exact dressing mechanic remains open. #8, #129, #618 are current; about 15 foundational moves is a proposed target in #8, not a fixed owner mandate. Game (phone-first) and editor (desktop-first fine posing, retaining phone usability for loading/viewing/scrubbing/export/local history) now share the static Vercel Hobby project ([game](https://suplex-saga.vercel.app/), [editor](https://suplex-saga.vercel.app/editor/)); supersedes claude.ai-only hosting, no extra paid service or ComicPile impact (#698). Actual model/phone proof and individual visually reviewed moves matter, not green source tests alone.

| Date   | Decision                                                                                                                                                                                                          | Issue        |
| ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ |
| Dec 27 | Until your third win, quick fights hold back teams that counter you                                                                                                                                               | #219         |
| Dec 27 | oxlint runs in pnpm check and CI as a gate                                                                                                                                                                        | #385         |
| Dec 27 | Routine Astra sheets and reviews go to Dot; tools/agents/astra.sh (6.3 low, limited usage) only for very hard 3D                                                                                                  | build-a-move |
| Dec 27 | Opus main manages releases and solves what the agents can't; Dot and duet build and review                                                                                                                        | job-board.md |
| Dec 27 | An empty tank costs about 30 points of landing chance (was 14), for you and rivals                                                                                                                                | #229         |
| Dec 27 | Never write code to fix or migrate old saves                                                                                                                                                                      | AGENTS.md    |
| Dec 27 | Knock-off counter: 75% to land, 8 stamina, the shoved man loses his turn (builder's numbers, tunable)                                                                                                             | #319, #323   |
| Dec 27 | Rivals climb and dive more (#317 chances), and you get a move to knock a climber off                                                                                                                              | #224, #319   |
| Dec 27 | Balance: your resisted blows never drop below the mirror of the rival style cap (0.69 / 0.65 / 0.5 by level)                                                                                                      | #226, #310   |
| Dec 27 | A rival's match injury heals after his next match                                                                                                                                                                 | #194         |
| Dec 27 | Knocked-out men miss 1-3 matches in hospital; pay to check your own man out early; adds to injuries                                                                                                               | #222         |
| Dec 27 | Shake, Electro-Bolt and salts usable between matches (stamina or health), never in the ring                                                                                                                       | #182         |
| Dec 27 | Nobody on the map can be robbed                                                                                                                                                                                   | #172         |
| Dec 27 | dot builds, duet (Sonnet) reviews, Claude fixes on demand and releases                                                                                                                                            | job-board.md |
| Dec 27 | Paint over the 3D poses: 3D for accuracy, OpenAI image generation paints key poses in the 2D style; the game plays them like ddt_spike (overworld stays painted, #283 closed)                                     | #273         |
| Dec 27 | Overworld men go 3D together with matches (superseded the same day by paint-over)                                                                                                                                 | #283         |
| Dec 27 | Claude launches the Codex workers; gpt-6.2-sol builds moves, Astra writes sheets and reviews                                                                                                                      | plan         |
| Dec 27 | Grapple overlaps allowed while locked up, capped at the approved depth                                                                                                                                            | #246         |
| Dec 27 | Camera turned about 15 degrees towards the front for all Blender renders                                                                                                                                          | #264         |
| Dec 27 | Painted heads on the Blender bodies                                                                                                                                                                               | #264         |
| Dec 27 | Matches go 3D with only the built moves; add moves as they are made                                                                                                                                               | #264         |
| Dec 27 | First target: one match with jab, body slam and the basic movements                                                                                                                                               | #264         |
| Dec 27 | Offload this week to Codex: Astra 6.3 low for move sheets and reviews, cheaper models for building; Claude for the hard parts                                                                                     | this plan    |
| Dec 26 | Blender, key poses written by script; Astra writes the anatomy                                                                                                                                                    | #244         |
| Dec 26 | Quaternius body and animations, our palette                                                                                                                                                                       | #244         |
| Dec 28 | **The game is 3D only from here on.** Full stop on all non-3D changes. Wrestlers only get moves that exist in 3D; more are added as they are built. 2D issues are closed; other non-3D work is labelled `on-hold` | #264         |
| Dec 28 | No model reviews code its own model wrote. Main coordinates and releases; it does not review                                                                                                                      |              |
| Dec 28 | **Matches are real 3D, fully painted**, with the wrestlers' own faces, hair and gear; replaces the Dec 27 paint-over. Art style open (samples). Fixed side camera, moves picked from a menu, city map unchanged   | #264         |
| Dec 28 | Switch to 3D as soon as any match works, even only punches; first priority                                                                                                                                        | #264         |
| Dec 28 | **Wrestlers are OpenGame Game Character Database 3D characters**, in matches and on the map, under their own names; no mixing with 2D. Replaces painted faces and 2D-likeness work. Keep the old art for now      | #605         |
| Dec 28 | Each new career draws 64 at random; the player may choose any of the pool. First theme is comic/anime; a choice of style at launch comes later. No gender labelling of characters                                 | #605         |
| Dec 28 | Pool is comic/anime minus Josh's exclusions, kid-looking and animal-headed characters (540)                                                                                                                  | #605         |
| Dec 28 | The game stays on claude.ai, with no connectors                                                                                                                                                                   | #605         |
| Dec 28   | Ship the OpenGame wrestlers without a cage, referee, managers or weapons on screen; they come in later updates. Replaces "every match type goes 3D before the release" | #605 |
| Dec 29 | The match plays as the 2D build did; only the art (3D men) and the moves (3D) change. Stances copy the 2D pictures; own body shapes, same size; smooth motion; bright and sharp; angled like 2D | #605 |
| Dec 29 | **Women are removed from the game completely.** Grown men and creatures (monsters, robots, animal-headed) wrestle; no kids. Replaces "no gender labelling" and the animal-headed exclusion | #605 |
| Dec 29 | Managers and other people become 3D models too, later | #608 |
| Dec 29 | **Move editor:** every move is one fully typed JSON file any LLM can tweak, fix and make; the game loads the moves folder at launch and has an Import button; none hard-coded. Desktop-first web link, roster men, body-size overrides, hit, miss and block, new moves. No new Blender moves. Plan: `docs/plan-move-editor.md` | #622 |
| Dec 29 | **Move from a clip:** the move editor takes a GIF or video, an agent drafts the move from it, and the clip plays beside the 3D view while Josh polishes (https://github.com/JoshCLWren/suplex-saga/issues/626) |

Josh selected Kojiro Sakamoto and Tane Whakatau as good OpenGame examples for the visual proof pair. Preserve full-quality source assets for evaluation; this does not authorize a wholesale roster replacement.

Josh suggested OpenGame `darius-mistry` as a referee candidate. Managers may use any otherwise eligible character; no manager-specific asset or catalogue role is required. Include this casting flexibility in the visual proof (#646); Darius is a candidate, not a finalized replacement.

Josh suggested `marcia-dunkley` as a cop visual candidate (#646). Targetable chase/combat assignment remains unresolved under existing eligibility rules; no gameplay exception is inferred.
| Dec 29 | **The move editor is a desk tool for posing.** Clarifies the earlier Dec 28 request for phone usability: phone play and viewing are the priority; preserve working loading/viewing/scrubbing/export/local history on phone, without requiring fine posing to be comfortable. |              |
| Dec 29 | **Moves should know where the bodies touch.** While posing in the editor, bodies nudge apart to touching-but-not-sinking (a "Keep bodies apart" toggle, on by default); grips and planted feet are never moved |              |
