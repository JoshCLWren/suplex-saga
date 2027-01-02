# Handoff: Suplex Saga

Written December 29, 11:49 am Central, by Claude; current integration status refreshed by Dot.
Update this file before you stop. Older notes: `docs/history/handoff-before-dec-29.md`.

## January 1 evening: where things stand (Claude Opus)

Decisions are recorded in `docs/decisions.md` (Jan 1 evening entry). #1024 (guard validator and preflight) is merged as 0.116.3; the `v0.116.3` tag is not pushed yet, because this session can't push tags. #1058 (resting support) targets main and needs a non-Sonnet review. Open: collision gate (Sonnet), 7 approved move PRs to ship, closing the old move PRs, #1050 referee GIF to be re-sent to Josh, #1055/#1007/#1028 held for the gate, #1057 idle approved, a different-proportion rig test.

## #1008 / #858 pole cancellation

[Offline fixed-target probe](tools/experiments/pole-probe/README.md) reproduces knee and elbow flips on three source rigs. Explicit winding reduces pivot steps but leaves hinge and hand penetration failures. Runtime unchanged.

## #1008 sampled hinge directions

[Standalone hinge CLI](docs/move-hinges.md) reads actual playback and reports bind and posed knee/elbow directions. Direction only, with no range enforcement or Ready gate.

## #903 offline walk comparison

[Ajian versus native approach](tools/experiments/walk-probe/README.md) measures actual Kojiro and Tane boot proximity, root travel and arm/knee changes. The offline per-foot solve reduces sole error but increases ankle travel. Keep native playback pending visual review.

## #1008 opt-in plant reach

Use `--reach` with the [offline physical checker](docs/move-physical-check.md) before rendering. See `tests/plantReach.test.ts` for Kojiro and Tane controls and unreachable targets. No correction or Ready gate.

## #903 referee palm tooling

Offline only. See tools/roster/palmTransport.ts and tests/palmTransport.test.ts. Use palmReach.ts on the native planted candidate (7b31c40c). Source skin reaches the mat at the fingers. Full palm coverage and gameplay still need review.

## #1008 opt-in support proof

Run `pnpm exec vitest run tests/groundSupport.test.ts`. After each playback draw, use `groundSample` with declared plants or a reason for release/flight. Pass consecutive snapshots for one actor and explicit metre and speed limits to `checkGround`. Drift uses joint pivots from first plant, contact uses skin minima (proximal calf for knee). No support forces, stability, joint angles, between-sample guarantees or Ready gate.

## #1022 guard elbow validator

Author-time only (`src/systems/guardValidator.ts`, `guardReference.ts`, `tests/guardValidator.test.ts`; notes in `docs/neutral-poses.md`). Measures elbows against the torso and compares them with the approved idle guard on the same rig. Raised arms are allowed in strike/lift/block/gesture/celebration/recovery/unknown contexts. No pose, default, move or release gate changed. `pnpm guard:check` now measures the solved skeleton of Kojiro, Tane and Lazaro ([receipt](docs/evidence/guard-skeleton-1022/README.md)). The chicken-wing fixture fails on all three; the get-up foot plant and crouch (from #1007, not on main) are lunge/crouch transitions, so they carry the `recovery` context (measured, not judged) rather than counting as a neutral guard. Still advisory; no default pose changed.

## January 1 live-playtest checkpoint

**Read [the owner's live playtest checklist #958](https://github.com/JoshCLWren/suplex-saga/issues/958) first.** The current priority is a coherent first gym chapter and a credible match, not adding moves or expanding maps. Regular PRs; the owner waived separate review only for this live feedback pass, not the ongoing move-author visual approval requirements. No audio; no edits to Josh's local checkout. The last verified game/editor deployment is 96d2091c (production workflow 53194344105: verification and cleanup passed). Rival rope-running and rotation fixes #981/#982 are merged at 2372db0; the next workflow skipped build/deploy/verify. Career benefit receipts #980 and drill rotation #983 are also merged at 13a0dec0; these later source changes are not verified live yet. A source merge is not a deployment.
**Coach practice (#902, merged):** First gym uses an ordinary coach match with real actors and normal legal moves, deterministic practice outcomes, and a single successful training allowance per completed career interval. Failure/exit are retryable; success +14 XP and +6 next-match stamina only. [Actual phone win/reload and desktop timeout/retry](docs/evidence/coach-practice-902/README.md). Full scene logic #1017 and lobby/HUD #1023 are merged; see deployment verification separately. Historical timing-drill evidence below describes superseded behavior.

**Turned-facing recovery (#958):** [Actual coach circles and lands the legal strike](docs/evidence/facing-route-958/README.md); practice front-reposition uses actual ring roots and existing distance price. Regular career front/rear route uses the merged #956 shared allowance and distance price; controlled actual German Suplex proof is in the same receipt. No independent budget.


- Merged: title hides Import Move (#947); fixed ten roster identities plus selected-wrestler live idle (#948/#949/#951). Start/Continue, actual source models, and editor/developer Import JSON paths were exercised.
- Chapter 1 ladder and champion, fixed style matchups, loss retries (#953); Chapter 1 finish receipt, Continue/reload and real next objective (#976). No new manager or city route. Real conditioning gives XP/one-match stamina, no cash (#952). The actual athlete's running/rebound frames and one-attempt rule work on phone (#978: 12/12, +14 XP/+6 STA, $110 unchanged). Existing purse/loss stakes and $55 physio care remain visible (#966). Goal progress/requirements, conditioning-use receipt and current Face/Heel meters and earned salary/stat benefits are now visible from existing data (#980), without new rewards; controlled actual phone win/reload showed 115% base pay and the actual spent buff. Rotation no longer abandons a live conditioning attempt (#983: portrait/landscape/paused, six touch inputs 12/12, result and saved attempt retained after reload).
- Gym singles upright idle now has planted guard shifts, faster fatigue breathing and a reduced-motion still. Per-model feet, actor scale and authored move/downed frames are unchanged; see [actual-model proof](docs/evidence/match-idle-903/README.md). Physical phone and Josh's visual acceptance remain separate.
- Actual referee observes both sides and checks downed actors (#959); visual MATCH START! works in phone/landscape/desktop without audio or premature turns (#963); empty decorative wall display removed with unchanged ring and actor placements (#965).
- The opening speed explanation uses existing Speed and initiative, not a new stat or player-first guarantee (#971). Before normal gym singles, opt into a visible handshake or wave-off, or ring immediately. Gestures use the actual models and never start turns before the silent bell. No conduct effects or early attacks yet. [Phone browser evidence](docs/evidence/prematch-957/README.md).
- Double-down recovery race and authored rest endpoints (#946/#962), pin count/kickout/facing (#961) and actual internal native cross-body cover (#967) preserve physical scale. Both Kojiro/Tane cover casts held one live pair with receiver exact anchors and real kickouts/menu; face-down branch has source-only regression coverage (#972); native phone route not visually certified. Recovery side-slot duplication and interrupted recovery charging fixed (#973). See docs/evidence/native-pin-960/.
- Rope-running uses real near-rope contact and distance-derived one-time stamina cost, with +10 next eligible attack allowance (#970; actual next attack and insufficient/no-room tests). Rival parity (#981) and physical route preservation on mid-run device rotation (#982: 169 sampled frames, 18cm contact clearance, 93cm inward exit, STA85→76 once) are merged, not yet verified deployed. No actor scale changes.
- Pending owner design/visual decisions: #956 stamina-only turn spending, no AP or fixed action count; allowance/refill formula must reflect Josh's actual stamina policy. #223 manager paths and broader progression on hold; #957 completed-handshake +5 Face after match settlement is a review candidate (#986), not merged; neutral plain bell/wave-off, no early attack or new heel rule. Actual native intro and controlled defeat/reload showed Face0 before settle, Face5 after, cash affected only by the regular $28 loss; full natural match timed out after first attack. #818 square ring comparison, current ring unchanged. Larger ring improves depth, not demonstrated elimination of clipping; stale #818 high ropes must not merge wholesale. All ten models measure ~1.8m; genuine size diversity remains #617/#605. Kojiro's towel is baked into his mesh/material; no separate toggle.
- Next actual player acceptance: new career → select distinct roster profile → coach practice/result → earliest legal challenger → visible start → jab/throw → downed endpoint → cross-body pin/kickout → result → Continue / next challenger. Use the real source model packs on desktop and phone; distinguish controlled legal browser probes from full organic matches and from owner's subjective visual verdict. No need to re-test already confirmed source-only checks as if they were local blockers.

## Body Slam retired at Josh’s direction

Body Slam and its scoop versions were removed from the match and editor catalogues, including legacy fallbacks and old saved import replay (#975, verified live at 5ade062c). Local user files and IndexedDB history are not deleted or rewritten. Other established slams, including the separately named Kneeling Side Slam, are unchanged. Prior visual evidence is historical; do not reopen the rejected scoop branch as active work.

## Retain authored downed endpoints

A successful Snap Suplex leaves both down by specification. Recovery legitimately favours whoever is fresher; Josh's Quick Jab then rival Snap Suplex produces Kojiro HP114/135 STA79/85 standing, Tane HP146/166 STA67/85 still down. Before, the exact bent-limb endpoint was replaced with the generic flat coffin sprite; the new stage retains an isolated render of each downed actor from the actual final native frame, at the same world anchor and metre. It releases on recovery, the next pair finish or scene disposal. No live scene lease kept, no changes to move JSON, pin rules, damage or recovery cost. Actual 390×844 controlled legal rival selection + hit rolls show identical anchors, stats and legal next menu before/after; Tane now visibly holds the authored pose. [Evidence](docs/evidence/native-down-pose-899/README.md).

## Gym purse & treatment visibility

Before booking, the gym now shows the current win payout estimate and loss stake from shared settlement math, including actual salary/cheat/manager modifiers. Healthy wrestlers see the Physio Kit price and existing kit count; injured ones retain the same Buy/Use flow and insufficient-funds receipt. Conditioning awards XP/buff, not cash. No changes to payouts, fees, manager availability or career progression.

## Chapter 1 gym ladder

The next opponent is ordered by actual style matchup, using saved rival loss records (there are no off-screen gym rival matches). A loss retries; all wins complete Chapter 1 and allow a final-challenger rematch. The gym displays the champion and both damage multipliers before booking. No payout, manager, drill, or animation changes.

## Historical: timed conditioning drill (superseded by coach practice)

The current gym drill uses the selected fighter's actual model-rendered running frames (same runFrame support as match approaches). Six rope timing windows get faster; early/missed taps and one input per rebound prevent mashing. Paused/tab-hidden time does not run. The saved per-match marker is reserved before play; abandoning or reloading spends the attempt without a payout. Grade earns 2–14 career XP and up to +6 stamina for the next settled match only. No gym cash payout and no immediate permanent max HP/STA increase. Result scrolls into view with score, timing breakdown and explicit reward. Actual 390×844 phone run: 5/12, +7 XP, +3 next-match stamina, $110 unchanged, restored used drill after Continue, next Kojiro match max stamina 88 rather than 85. Zero JS/HTTP errors. Physical match rope rebounding is separate #901; current rope-run implementation and rotation results are summarized in the live-playtest checkpoint.

## Fixed-character career selection

The initial career picker lists every active/bookable source-quality gym fighter (currently ten) and excludes held candidate models. Profiles follow model identity: each uses the existing canonical original gym roster stats, style, bio and moves, without random reroll or player-edited names/stables. Selecting shows existing matchups, all six stats, and an actual model portrait; Back changes selection, Start enters the gym as that fighter. Existing saves keep their stored hero and wrestler progress. New career identities survive Continue. Preview animation is a separate coordinated lane; this selector uses the actual static model portrait fallback.

## Clean player title menu

Import Move, imported history and recovery controls are hidden on the ordinary game title. Authors can still use the existing editor Open JSON or test Ready exports at the game URL `/?move-import=1`. Saved imported moves still load as before; no storage or catalogue changes. Existing Start/Continue actions are untouched.

## Gym singles: recovery race candidate

When both wrestlers are posture-down, the playable gym turn queue awards initiative by normalized remaining stamina plus health, using existing queue order for ties. A maximum of one reclaimed initiative per two-turn exchange prevents repeated double-down starvation. A wrestler must afford the recovery cost (4–10 stamina based on health fraction) before visually rising; no attack or legal menu until the scene-clock rise completes. HP-zero knockdowns and their finish/revival rules are unchanged. Recovery preserves current ground anchor, facing and scale; existing actual-model support frames are stepped through, not a continuous new get-up clip. Interrupted recovery never spends stamina. Focused tests cover both castings, ties, single downed wrestler, duplicate and interrupted recovery, and exhaustion. Full browser acceptance pending. Related #899; no move-file or rope mechanics changes.

## Reusable planted running approach

Authoring-only source segment for the Anvil/Thunder lariat repairs: 13 unchanged-clock keys from the approved Running Lariat, rigidly placed at the candidate's heading and horizontal origin. Actual candidate libraries each travel 1.504 m in 0.47 s with authored support intervals retained. Their existing plant keys ground the opposite foot from the shared exit; do not auto-join. Existing move PRs still require contact/elbow fixes and real visual evidence. No Ready moves changed. [Author command](tools/moves/segments/README.md#reuse-the-planted-running-lariat-approach).

## Move review: gait diagnostic

The segment inventory flags possible two-foot glides in authored keys. Use the findings to inspect and repair existing PRs, not to reject deliberate slides or treat absence of warnings as visual proof. In the reviewed Tilt-a-Whirl opening, both wrestlers glide on all three outcomes. In the miss, the receiver’s left/right sole targets travel 49/69 cm before the second key. No game or move files changed. [Author command and limits](tools/moves/segments/README.md).

## #903 official count/travel ownership

[Actual controlled desktop official count and natural win](docs/evidence/referee-travel-903/README.md): 194 sampled frames, preserved original Darius atlas/scale, explicit approach, three count gestures, final winner/purse. Tween cancellation and reflow no longer compete with explicit gestures. True alternate gait remains separate: runtime generation not shipped due native proof stability, measure single offline replacement atlas.

## #900 fitted authored slam emphasis

[Controlled real desktop German Suplex camera receipt](docs/evidence/impact-camera-900/README.md): exact authored 36-damage contact, base goal 1.100→fitted 1.126, fixed metre, no motion/scale change. Phone actual contact not yet verified; both-axis fit regression covers interpolation. Previous #905 timing remains unchanged.

## First gym position continuity + authored impact polish — review candidate

Integrated independently reviewed #905 (Sol pass on 210134d1) and #904 (different-model pass on 30d865a0) with current main 8b74c859; the combined tested source tree is 36e8828b44f7f66115d701481882f357de482f8d.
Both original visual/technical proof sets remain in docs/evidence. No move JSON or model size/material changes.
The continuity step-off for unsuccessful ordinary pins keeps the receiver fixed; exact
kickout and rope-break tests check the awaited walk, open-side edge placement and
heading. The combined natural match did not reach an ordinary pin, so no new visual
pin acceptance is claimed.

Actual 390×844 legal game: 9 actions; 17 initial native file runs each emitted one
cue at the exact authored impact, including 6 landed hits/slams and 11 whiffs;
one separate held release run emitted no second cue. 2,082 observer samples, no
detected settled-menu root drift or flip, no page/HTTP errors. Tane won naturally
with Camel Clutch, returned Kojiro to the gym ($82, 0W/1L). Build, typecheck, lint,
size and all 1,333 tests / 235 suites passed. [Combined receipt](docs/evidence/gym-continuity-impact-905/combined.json).
Independent integrated review and final hosted CI are required before release.
Position continuity and impact only: recovery scheduling, running/rebound actions
and referee behavior remain separate. Authors submit complete Ready moves via
regular PRs, not GitHub Drafts or status-only followups; no new claims while the
move review backlog is unresolved.

## Curated roster + approved Dropkick and Spear — next release candidate

Exact tested source 6fc4727c: roster integration dfe62dc0 plus independently
reviewed exact Dropkick #791 and Spear #792, then two status-only Ready
changes. Josh accepted both animations. Five active gym models (two starters,
Lazaro, Donato and Darnell), six stored candidates including held Esteban; old
four-model saved careers append identities without replacing progress. No
source model material/geometry reduction. Unshipped Niran still blocked by
single connector upload limit. No other move promotion or runtime changes.

Actual full 390×844 normal match: legal Dropkick hit 26, two misses, recovered
from rival Camel Clutch, legal Spear miss, natural pin defeat and returned to
gym with four bookable rivals. 576 native frames, common physical scale
discrepancy max 1.42e-14, zero JS/HTTP errors. Separate short normal legal
Spear hit at a single explicitly controlled random roll 0.01 dealt 28 damage
and restored menu; 234 native frames, zero mismatch/errors. Both strict move
checks and all local check constituents passed (1067 tests / 191 suites).
See [actual proofs](docs/evidence/roster-ready-moves-1231/README.md),
[Dropkick](docs/evidence/dropkick-558/README.md), and
[Spear](docs/evidence/spear-polish-459/README.md).
Ring leg/rope world-metric concern remains a separate active investigation;
no attempt to change the approved poses or fighter scale in this batch.
Coordinator owns final independent combined review, hosted checks and one
production deployment. Branch author does not merge or deploy.

## Combined physical scale, perch and approved Lariat — release candidate

Exact tested source 1b8f1b4f combines reviewed perch (#786) and ordinary
model-scale continuity (#787), corrects native pair/referee resize reflow,
and transfers the owner-approved #766 Lariat move and evidence only.
One common stage metre across both wrestlers, active/held pose, support
atlases and referee; no template-dependent render height. Actual source
geometry, materials and move rules retained. Perch camera keeps bodies and
pad visible without changing existing normal stance framing.

Real 390×844 whole match: Kojiro vs Tane with Darius; two actual legal Lariat
hits for 26 damage each, natural Boston Crab submission victory, returned
gym at level 2 and 1W. 333 native frames, maximum scale difference 1.42e-14,
zero JS/HTTP errors. Actual normal portrait/landscape Body Slam also
completed and restored menu. Full local check 1065 tests / 191 suites and
build passed. See [combined proof](docs/evidence/native-reflow-596/README.md),
[perch](docs/evidence/perch-framing-596/README.md), and
[physical scale](docs/evidence/model-height-continuity-617/README.md).
Existing wide overhead perch stance remains pose-polish scope; no new move
promotions, hold reversal, roster or unrelated visual changes in this batch.
Dot coordinates independent review, final Git-triggered deployment and
production verification; branch author does not merge/deploy.

## Ring materials follow-up — review pending

PR #714's duplicate ring is superseded: only its materials (woven canvas,
blue/white/red ropes with ties, gold apron trim, pad trim, dark metal posts)
were ported into the merged real ring's render pipeline
(`tools/ring/materials.ts` + `render.entry.ts`), layers regenerated, projection,
mat bounds, layers and gym backdrop untouched. Kojiro/Tane/Darius standing,
Quick Jab and counted pin checked at 390×844 before/after with identical
ring-box and feet/referee/pin coordinates. See
[ring-materials-590.md](docs/evidence/ring-materials-590.md). Independent visual/material review passed; syncing current main and removing two casts per review; no self-merge.

## Combined gym match / held-pair checkpoint

Actual normal 390×844 combined candidate fd392937 completed seven game turns:
Tane pinned Kojiro, loss persisted and returned to small gym with both other
opponents bookable. Cold 5.552s, zero page/resource errors, zero unused legacy
manager atlas requests, no renderer crash. A visible duplicated-body bug in
the natural Camel Clutch menu traced to pre-existing arena relayout revealing
the individual sprites under the retained native pair canvas. Narrow ownership
fix prevents relayout and static hold update from re-showing them; preserves
rest pose/shadow/solo-miss/release semantics, no move or rules changes.
43 focused tests and typecheck passed. Targeted actual native hold fixture
at 390×844 passed: one live pair, both support sprites hidden before/after
layout, stable shadows, no duplicate bodies; unlock showed frame 85 down
and frame 0 guard, no errors/missing/manager atlas requests. Independent
review pending. See [real audit](docs/evidence/natural-support-596.md).

## Natural shared support-pose checkpoint — review pending

Owner's chicken-wing ready pose corrected across idle and all breath frames;
relaxed upright standing/tired, reciprocal walk/run, distinct face-down
rest vs active pin cover. Exact Kojiro/Tane/Lazaro and held Esteban native
support sheets rebuilt at unchanged resolution with content-addressed 30
cells; no source mesh, texture or authored move change. Actual 390×844
ordinary booking in the new ring reached visible match menu in 5.192s; normal Quick Jab completed a two-turn exchange back to
the player menu, no errors or missing requests.
[Before/after evidence](docs/evidence/natural-support-596.md); 38 focused
tests, type/lint/size passed. Independent review/CI pending. Full natural
motion and move-specific contact quality remain separate.

## Real training ring checkpoint — merged green

The actual old green canvas is replaced in the ring candidate by authored Three.js gym geometry
(platform, posts, three ropes per side, pads, light canvas and apron), compiled into three
transparent/opaque aligned static layers. Actual source Kojiro/Tane/Darius standing and counted
cover checked at 390×844 and 1280×800; three-count victory in both, all bodies visible, no missing
assets, page errors or old ring art requests. Near ropes fade without changing pin/camera or
match coordinates. See [before/after actual game evidence](docs/evidence/real-ring-590.md) and
40 focused tests. Independent review and CI passed; merged to main; full live mesh staging, managers, wider venue
visuals and natural-move/idle polish are separate.

## First-gym checkpoint — December 30 (historical starter-pair proof)

Josh has narrowed the first playable release to one good gym/arena and a few credible adult wrestlers.
On `dot/source-models-646` the ordinary title/creation/booking flow has four curated fighters
(Kojiro, Tane and two reserve opponents), not a random map/64 actors. The two full-source models
are preserved without texture/mesh reduction. A cold actual 390×844 source-pair booking reached
the move menu in about five seconds using a lossless cache of the same 29 required procedural
3D support frames; live typed moves still render the actual source meshes. Quick Jab and Body Kick
both completed in the last bounded retest, followed by Body Slam and Camel Clutch. Kojiro won
a natural eight-turn match against Tane and returned to gym booking with one win, no losses,
no browser errors or missing requests. The earlier turn-four software renderer crash did not
recur after measured profile caching and clone resource disposal. Independent review
then found repeated-battle ring/pair texture ownership and off-screen rival simulation bugs.
The repair was validated with a second normal ten-turn victory and same-browser rematch: all
three rivals stayed bookable, the ring texture survived, the old pair canvas was removed,
and a live Quick Jab completed using the new canvas. No errors or missing resources. See [first-gym-596.md](docs/evidence/first-gym-596.md)
for screenshots, measurements and blockers. The source-quality gym and repeat-bout repair merged on December 30. Later Darius officiating also merged.
The actual 3D ring/referee/managers and wider world are separate work.

## Active source-quality gym reserve checkpoint — review pending

The new reserve lane retains four exact saved source-quality identities, but enables only Kojiro,
Tane and Lazaro for ordinary bouts. The actual Lazaro phone-viewport menu took 11.314s cold and a
real live Quick Jab turn completed. Esteban also rendered correctly, but cold readiness measured
62.026s and 45.107s; a bounded trace showed native parse and atlas decode/copy were not the whole
remaining delay. Esteban is held from gym booking and background fetching while preserving his
source model in the editor and saved record. No quality downgrade or timer bypass. See
[reserve proof](docs/evidence/gym-reserve-source-quality-613.md) for actual screenshots, exact
model/cache hashes and 61 focused tests. Independent review/CI pending.

## Current handoff — December 30 product reset (governing)

Josh's latest direction (10:18 Central): playable, good-looking 3D wrestling that makes sense, not editor-first or factory-first. [#8](https://github.com/JoshCLWren/suplex-saga/issues/8) is the current charter; [#618](https://github.com/JoshCLWren/suplex-saga/issues/618) and [#129](https://github.com/JoshCLWren/suplex-saga/issues/129) define the move foundation. The approximately 15-move first foundation is a proposed target, not an approval of every draft. Preserve typed JSON and existing owner-edited moves. Keep the hosted editor usable at phone width for loading, viewing, scrubbing, exporting and local history, as supported today; fine posing remains desktop-first (Dec 29 desk-tool ruling clarifies the earlier Dec 28 phone-usability request). Curate believable adult OpenGame pro-wrestler/fighter placeholders at source quality. Real 3D referee and managers, ring/ropes/venue depth, coherent NPC attack eligibility and match consequences, meaningful visible outfits (disable unsupported controls) are the game priorities. Do not assume an outright scuffle ban or design a new outfit system without evidence.

**Verified baseline:** [game](https://suplex-saga.vercel.app/) is live at `32b552d1` and [editor](https://suplex-saga.vercel.app/editor/) at `bd411431` ([deploy receipt](https://github.com/JoshCLWren/suplex-saga/issues/621#issuecomment-8226575253), [editor receipt](https://github.com/JoshCLWren/suplex-saga/issues/621#issuecomment-8226912485)). Actual production HTML/JS and game model pack served; 95-ID editor catalogue. Local staged editor real packs: selector, scrub, elbow drag, Undo, save/reload and Ready export at 390×844 passed. Production full match has not been repeated to conserve Hobby quota. No public write APIs or second Vercel project; browser-local versions/manual JSON Import, loopback-only request queue excluded. #698 protects shared Hobby quota without changes to ComicPile.

**What a full match actually showed:** [#688 audit](https://github.com/JoshCLWren/suplex-saga/issues/688#issuecomment-8226496226) rebuilt `e8366fc9`, local software-rendered 390×844 Chromium with actual Dragos Ionescu/Kazuma Yanagida packs, five turns from bell to pin, result and map, zero page errors after routing exact CDN dependencies locally. Visible slams, Spanish Fly, splash hit/miss and real-model run-in. It also showed a flat 2D ring, cropped pin, hovering top-rope attacker and leftover painted referee (no manager selected); pin repair [#697](https://github.com/JoshCLWren/suplex-saga/pull/697) is independently approved and green at `63101811`, pending combined merge, not shipped. No real-roster visual acceptance, physical phone, complete hosted match, tag or chosen Kojiro/Tane/Darius proof yet. The selected proof pair is absent from current packed roster. Full-source demo #646 is separate, not production. [#613 asset comparison](https://github.com/JoshCLWren/suplex-saga/issues/613#issuecomment-8197826422) measured a source 4096px color/2048px normal/ORM, 153,839 vertices versus shipped 512px capped, color-only, 33,320 vertices for Declan. Half-size rendered sheets are a separate quality issue. Preserve full source assets; do not blindly resize or claim that adding a 3D ring source file makes the live ring 3D.

**Pending reviewed fixes:** #620 history-list/read recovery [#696](https://github.com/JoshCLWren/suplex-saga/pull/696) (`6da1662c`) and #688 edge pin viewport #697 (`63101811`) each have independent approval and green checks. Both await combined merge; neither is claimed shipped by this receipt.

**Move inventory:** 95 typed files, only six Ready with three authored outcomes (Body Slam, Camel Clutch, Senton Bomb, Standing Spanish Fly, Top Rope Shooting Star Press, Top Rope Splash), 26 hit-only Draft and 63 empty Draft. No Ready basic punch or kick. Only complete legal moves may be offered. See #618 for the foundation queue; strict validation, actual visual proof and independent review before individual Ready promotion. No mass promotion.

## Historical December 30 release/checkpoint notes (not current acceptance)

**Josh's rulings:** ship approved moves once they load, appear in the match menu under
their authored conditions, and work through a match; defer ordinary animation, contact
and size-fit polish to the editor. Use an animated GIF if a new visual decision is needed.
Agent tooling is low priority as long as the job board is current and the **local deployed
scripts** (`~/.local/bin/suplex`, `~/.local/bin/watch-agents`, which still carries the Capy
stale-reminder) are authoritative over the repo copies. Feel free to choose what to merge;
he wants fewer open PRs, and wants them presented one at a time with changes, risk and options.

### Shipped today

- `0.115.0` Senton Bomb Ready with real turnbuckle post staging and camera framing.
- `0.115.1` four typed editable Drafts from the old Blender previews (Frog Splash, Body Kick, Forearm to the Back, Fist Drop); GLB and match list unchanged.
- `0.116.0` Top Rope Shooting Star Press Ready (main `1c897652`, release PR #690, closed #672). Standing Shooting Star Press removed per Josh ("only keep the latest"; keep Top Rope, drop Standing). Verified at 390×844, 844×390 and 1280×800: unlocked when on top, foe down, 30 stamina + 35 momentum, plays through to a hit with damage, zero page errors. `pnpm move:check`, `pnpm check` (879 tests), `pnpm format:check`, reproducible build and hosted check passed.
- `0.116.1` fixes `tools/playtest/session.mjs` (main `8c17ee9c`, PR #691): added the missing `moveBundle` esbuild plugin so `suplex:move-folder` resolves and the logged play server builds and serves the game. Josh hit this error immediately on `node tools/playtest/session.mjs /tmp/opencode/playtest.log`; my earlier game checks served `dist/bundle.js` and never ran that server. Lesson: run the exact command before recommending it.
- `0.116.2` move-system repair (main `f34086d0`, release v0.116.2): all wrestlers use OpenGame 3D models everywhere — no 2D fallbacks, no painted stand-ins, no random default skins. Added `src/scenes/three/ring3d.ts`, but subsequent actual game proof still showed a flat green ring. Six of 95 move files have full hit/miss/blocked animation data (Body Slam, Camel Clutch, Senton Bomb, Standing Spanish Fly, Top Rope Shooting Star Press, Top Rope Splash), 89 are Drafts to build in the editor (26 hit-only and 63 empty in the Dec 30 audit); they are not Ready match-menu moves. Moves without 3D animation data throw a clear error instead of showing 2D art. Move editor consolidated to single URL at `http://127.0.0.1:8001/`. Removed `painted_a.glb` stand-in (missing model = hard error). `model` required on `WrestlerAppearance`. `pnpm move:check`, `pnpm check` (879 tests), `pnpm build` all green. Verified match loads at 390×844, 844×390 and 1280×800 with zero crashes.
- Consistency: removed every 2D fallback so all wrestlers use their OpenGame 3D model everywhere — overworld player, rovers, fans, staff, cops, match units, portraits, contest pictures. Removed the `painted_a.glb` stand-in from `src/scenes/three/models.ts` (missing model = hard error, never a zombie stand-in). Removed `outfit` gating from `wrestlerSheets.ts`, `wrestlerPortraits.ts`, `contestPicture.ts`, `MoveStage.ts`, `units.ts`. `model` is now required on `WrestlerAppearance` (`src/types/appearance.ts`).
- Ring: historical implementation claimed a replacement of the flat ring; later actual game audit contradicted the visible result. Verify actual rendered ring/ropes/pads in #590, #688 and #609.
- At this historical checkpoint the packs were a local symlink. They have since been committed and staged for Vercel; do not overwrite a local setup.
- Closed shipped issues #670 (Standing Spanish Fly), #676 (Senton Bomb) and #681 (agent board consolidation).

### Local checkout

Historical local checkout receipt at `f34086d0`; do not assume it describes the current local checkout. Fetch current main and verify the tracked OpenGame packs exist; never fall back to painted stand-ins. Deployed local scripts in `~/.local/bin` were not overwritten by main's newer copies.

### Playtest

- `pnpm dev` → `http://127.0.0.1:8000` (Phaser CDN, needs internet)
- `node tools/playtest/session.mjs /tmp/opencode/playtest.log` → logged play server on port 8000
- `pnpm editor` → `http://127.0.0.1:8001/` single move editor (OpenGame models from packs)
- `window.game.startMatch('singles')` / `window.game.goToRoom('jail')` / `window.game.state` from console

### Open PRs and parked work

At this historical checkpoint there were zero open PRs after walking each one with Josh on December 30 (changes, risk, options one at a time). Closed as superseded: #591 reshaped bodies/Top Rope Splash, #594 saved-look gear colours, #595 modular painted faces, #604 old-stage match transitions, #552 old-stage 2v2 tag; #597 face-bake scripts closed with idea parked in #593; #501 Running Lariat v4 preview closed with v3 kept as baseline. They targeted retired 3D-stage branches / old GLBs and conflicted with the current GLB + typed move files direction. Still-open follow-ups: #688 phone match continuity/tag coverage, #593 projected faces (parked), #495 Running Lariat v4 (v3 kept).

Further decisions: present remaining PRs one at a time with changes, risk and options; no batching.

## Standing Spanish Fly (#670)

`codex/standing-spanish-fly` adds `moves/standing_spanish_fly.json` as a draft. The left hands hook the
opposite upper backs from hook through open. Watch the release into brace, the shoulder bump and the
staggered leg recoil. Miss ducks out before launch. Block keeps the defender planted through the drive.
Codex rendered both painted match GLBs with momentAt and poseSequence from two angles. The move
checker passed and all nine reference size selections returned zero overlap intervals. These use one
reference build. An independent reviewer should check the release and boot plants on private roster
packs, especially mismatched sizes. Keep draft until visually approved. See the issue for CI status.

## Typed drafts extracted from four legacy previews

Body Kick, Fist Drop, Forearm to the Back and Frog Splash now have editable
hit drafts. Their temporary Blender clips were exported for extraction, then
the shipped animation library was restored. Re-export the four authored clips
before running the existing comparison tool. Independent review passed the
bundle as editable drafts. Forearm and Frog Splash still show reference
capsule overlaps, and the four drafts need real visual comparison and any
missing outcomes before Ready promotion.

## How to work with Josh

- Call him Josh. Never "the owner".
- He has ADHD and is often on his phone. Be short. Plain words. No PR or issue numbers when talking to him.
- Decisions: give 2-4 choices, your recommendation first. Do not chain questions or ask what to do next.
- It is a local toy game. **Do not add reviews, approvals, gates or other process he did not ask for.** When he says
  release, release: pull request into `main`, merge when checks pass, bump `version`, tag.
- Show, do not describe: a picture or a video (MP4 plays on his phone; GIFs often do not).
- Never call the move editor or its parts "chain".
- Before saying something is done, **use it the way he would**. On December 29 the editor passed 680 tests and he
  could not pose a wrestler with it.
- The computer is his too. If you drive Firefox, activate the window first (clicks otherwise land in his terminal),
  and give focus back.

## Release 0.110.1 (Capy)

- 0.110.1 bumps `version` and rebuilds `dist/bundle.js` on top of main `492274c1` (editor integration, sound/props/import, compact workspace, retime/save/import recovery).
- Quick pose preset fixes: Standing at a mid-move step keeps planted feet at their existing targets and solves the hips for straight legs (no foot-slide export errors to neighbouring keys); posed arms hang 19° out instead of 9° (no forearm/hip self-overlap). Pair-aware size overrides preserved.
- Verified in Chrome 1280×800 with the real roster models on the final compact dual-view editor, `body_slam` / `hit` / `impact`: attacker Standing (pitch 0, feet targets unchanged, slides `no`, no clipping), defender Face up (pitch 270, open straight arms, feet marked sliding, no clipping), dragged attacker and defender elbows, knees, head and chest (hand/foot targets unchanged, Export JSON valid after every edit), defender Face down (pitch 90) and Undo restored pitch 270; no page errors. Quick pose buttons in viewport at 390×844 and 844×390. `node tools/move-editor/acceptance/quick-presets.mjs /tmp/editor-acceptance` passes.
- Capy's historical sync receipt reported `pnpm check` 135 files / 763 tests, formatting ok and build done. This
  is not an exact test count for the released tree `39ab772e`; that count is not established here. The later main
  batch `bb39a814` has its own 787-test hosted receipt, recorded below.
- Actual roster checks in `docs/editor-local-checks.md` remain only partly verified (this body slam pose at 1280×800; not a full match, not every move).

## Cold-load readiness repair (Capy, Dec 29)

Branch `capy/loading-644`, updated after independent changes-requested reviews; no version or dist bump. Fixes #644 on the
real 3D packs: models fetch/decode with bounded concurrency (4) while the single shared WebGL painter stays serialized.
Player, rovers, shadows, labels, taps and battle units wait for the first painted standing/walking pictures; title skips
painting the player and crowd; Continue rebuilds them; the bell and run-ins wait for usable sheets; battle-royal spare
men hold painted idle frames until their rest-of-sheet poses finish.

Repairs after the reviews:
- **RoyalBrawl asymmetry:** `step()` checks `wrestlerSheetComplete` for both the man and his partner before any trading
  or rope frame; if either is incomplete, both hold `POSE.IDLE`. Lone incomplete men also stay idle.
- **Dojo combat readiness:** `combatReady.ts` requires `playerReady`/`rover.ready`, active sprites, complete published
  sheets and painted attack/hurt frames, so HURT, FLAT (KO) and TAUNT (scuffle break-up) cannot expose unpainted
  frames. `mapFight.ts` gates player attacks and skips non-hittable targets; `rovers.ts` gates chasing and both
  blow-trading paths while neutral movement continues; hidden wrestlers no longer block `tapToTalk`.
- **Run-in/bell lifecycle:** new `bell.ts` binds the bell callback and its 350 ms turn-start timer to the match,
  `matchToken`, active scene and `animating` phase; `BattleScene.init`/`shutdown` cancel pending waits and clear the
  token. `runIn.ts` captures match/token/victim, checks `stillHere()` after every await, waits for
  WALK_1/IDLE/WIND_UP/CLOTHESLINE and victim HURT frames before spawning, and destroys the run-in sprite on abort.
- **GPU-published frame readiness:** `wrestlerSheets.ts` separates CPU-painted poses from GPU-published poses. Only
  `publish()` after `canvasTex.refresh()` marks frames usable and wakes frame waiters; non-FIRST waits stay blocked
  until `onDone` publishes the full sheet (including belt repaints). `modelSheet.ts` reports each pose via `onPose`.
- **Regression tests:** `tests/royalReadiness.test.ts` (4), `tests/dojoCombatReadiness.test.ts` (14),
  `tests/battleReadinessLifecycle.test.ts` (8) and `tests/sheetPublishReadiness.test.ts` (1) cover asymmetric royal
  completion, hidden/unready/incomplete dojo combat and taps, deferred run-in/bell invalidation, and CPU draw versus
  published readiness.

Verified on merged latest main `ed7b643f` at `2545b00d` with SwiftShader and hardware WebGL (ANGLE OpenGL, Intel
UHD Graphics 630) in headless Chrome at 390×844 with real packs, no page/console errors or failed requests:
- **Watcher (vault heist):** banker sheet hidden until painted; visible+painted at 2.45 s hardware / 2.57 s
  SwiftShader; bell waited and turns started at 6.66 s hardware / 12.43 s SwiftShader with the watcher visible and
  painted, 0 violations.
- **Finish belt repaint:** non-champion won a singles title; player sprite stayed visible and painted throughout;
  TAUNT frame hash changed (1,297 pixels hardware, 766 SwiftShader; gold pixels 10→68 hardware, 164→219
  SwiftShader); victory state reached with champion true and 0 violations.
- **Run-in mid-match:** deterministic ambush from a stable player turn; run-in sprite spawned only after
  WALK_1/IDLE/WIND_UP/CLOTHESLINE/RUN frames and victim HURT were painted/published; observed frames 65–68 → 0 → 20
  → 19, victim damage 172→151 hardware / 192→169 SwiftShader, sprite destroyed and turns resumed with 0 violations.
- Earlier full dojo/title/royal smoke on the same branch: 0 packs on title, loading gates, all ready 17.8 s
  SwiftShader, warm rebuild 18 ms, 10-man royal 18.1 s, 0 exposed-unpainted violations.
- Browser script: `/home/josh/.capy/work/loading644/validate_paths.mjs`; JSON and screenshots in
  `/home/josh/.capy/work/loading644/evidence/`. `pnpm check`: 158 files, 872 tests passed; format, file-size and move
  checks passed.

Known residual from review, not fixed: urgent jobs in `modelSheet.ts` `work()` still call `models.model()` directly
outside the four-slot prefetch bound, and a never-settling load can still hold the serial painter. Reviewer noted it is
not an additional release blocker by itself.

Still unverified: physical phone and other GPUs (only SwiftShader and this machine's Intel hardware WebGL were run);
viewports other than 390×844 for the three path checks; battle move reactions can still use later sheet poses while
rest-of-sheet batches paint, though combat/run-in waits now require published poses. Selector usability (#645) and
visual proof (#646) are separate lanes.

## Selector tile theme and loading state (Capy, Dec 29, 4:34 pm)

Branch `capy/selector-645`, pending independent review; no asset, version or dist changes. Builds on Dot's merged paged
and accessible selector. Local real-roster check at 390×844 and 1280×800 found the tile grid still showed the flat grey
placeholder color (`#777`) behind transparent character art after loading, and showed blank grey boxes with no loading
affordance while face sheets loaded.

Tiles now use the same dark blue radial theme as the create preview; while a sheet image loads, its picture shows an
animated shimmer; `paintFace` marks the picture painted once the sheet image has loaded (cached per sheet, no duplicate
sheet requests). Verified in headless Chrome with the real 3D packs at 390×844, 1280×800 and 844×390: 48 tiles per
page, 3/10/6 columns, 9/30/12 visible tiles painted after a frame, 0 duplicate sheet requests, 1.2 s delayed sheets
showed the shimmer then the characters, no page/console errors; search resets scroll, no-results message, Escape/Back
and pick identity still pass. Selecting Akira Hayashi through the preview and starting career kept model
`akira-hayashi`, player name AKIRA HAYASHI and requested 9 model packs. `pnpm check`: 151 files, 834 tests; format,
file-size and move checks pass.

Remaining blocker: selector preview art is 180×300 per character from the existing face sheets; at 1280×800 the create
preview displays it at 365×609, so it is upscaled and softer than the tiles. A sharper desktop preview needs
higher-resolution selector art or runtime 3D rendering; no assets were replaced or downscaled. Actual phone hardware
and cold network loading remain unverified.


## What he wants now

The **move editor**, so he can polish moves himself. Then the 3D game. Only 3D work.
Plan and his rulings: `docs/plan-move-editor.md`, `docs/decisions.md`, issues #617-#622 and #626.

What he asked the editor to do, and where it stands:

| Ask | State in the merged editor on main (0.111.0) |
|---|---|
| Stop anywhere on the timeline and drag a wrestler | Works: hands, feet, hips; a step is made if needed |
| Rotate a wrestler without typing degrees | Works: the round arrow grip; "also turns later steps" box |
| Drag elbows, knees, head, chest | Integrated and synthetic browser-tested |
| Face up / Face down / Standing buttons | Integrated for either wrestler, undoable and autosaved |
| Front and side views together | Integrated, both draggable |
| Hands stick to a body part and follow it | Integrated: body-relative hand/foot drops and visible target labels, follow when the target moves |
| Retime, add and delete steps | Works |
| Drop a GIF in and get a drafted move (#626) | Reference pane, export/import and private local agent inbox integrated; hosted service not wired |
| Big wrestlers, few buttons | Compact workspace merged into main; stage larger, secondary controls disclosed; real roster check still local |

**Do next:** eleven batches are merged into main: editor integration at `b1ad1784` (707 green), game sound/props/import at `20e996eb` (725 green), the four Freebuff editor repairs at `c13806d2` (739 green), compact workspace/reference clip recovery at `469b0b5c` (739 green), timeline, coverage audit and game import recovery at `492274c1` (759 green), documentation reconciliation, contact-span controls and local Ready handoff at `99235911` (764 green), held-prop authoring/failed-save recovery at `ba6cebc` (772 green with Capy’s 0.110.1 fixes), contact/prop form retention at `fd7125ec` (772 hosted green), draft-detail editing plus corrected drag/menu/checker coverage at `bb39a814` (787 hosted green including phone), span-navigability/documentation reconciliation at `2b007705` (791 hosted green), and four authoring controls at `ee60f950` (exact source head `2fe8afcb`, 804 hosted tests green). All independently reviewed and CI green. Capy separately published repository version 0.110.1 at main `39ab772e`, rebuilding dist and fixing quick pose presets. Josh/Codex then landed repository version 0.111.0 at `54e226ff`, included in current main `c004cbc1`. The authoring source passed all 804 hosted tests, but the subsequent release commit CI stopped before tests at the dist/ release-branch guard (release was on a dot branch); Josh merged it. That is not a green release-commit CI receipt, and the guard is unchanged. Hosted publication and full actual-roster/phone match validation remain unverified. The latest retime/save/nearest-key repair, Agentastic test audit and game import recovery are independently reviewed and merged. Documentation reconciliation, contact-span controls and the local Ready handoff are independently reviewed and merged into main. Weapon/prop-span authoring and failed-save recovery are merged into main. The unsubmitted contact/prop form retention fix is independently reviewed and merged into main. Agentastic’s draft-detail and typed coverage corrections are independently reviewed and merged into main. The last reported structural span repair and documentation reconciliation are independently reviewed and merged into main. New key metadata, existing-rule editing, outcome metadata and empty-Draft Start hit controls are independently reviewed and merged into main. Next, use Josh-polished existing and newly created Ready moves with real wrestlers in a complete real-roster phone match, wire and test the private hosted store/agent adapter and publishing, and continue actual content polish (including the empty drafts) from Josh’s visual feedback. No production move data was changed by these repair batches. Do not claim a hosted deployment.

## Compact editor workspace

Independently [reviewed by Terra](https://github.com/JoshCLWren/suplex-saga/issues/619#issuecomment-8195710535) at `65cfb283`. Fewer permanent controls, advanced controls disclosed when needed, both views maintained, no page scrolling. Reference desktop stage increased from 354 to 544 px (+53%); phone stage from 388 to 477 px (+23%); dense-timeline integrated run measured 460 px with no scrolling. No pose or move data changes. Merged into main at `469b0b5c`; real-roster confirmation on Josh's device is still pending.

## Reference clip and request recovery

The initial clip repair received changes requested, replaced by independently [Sol-reviewed](https://github.com/JoshCLWren/suplex-saga/issues/626#issuecomment-8195745835) successor `acb47ada`. Replacement of an existing clip or outstanding request needs clear consent; cancellation preserves clip bytes/identity and valid older return, confirmation rejects stale returns. Busy operations clear file inputs and explicitly request retry, not silently dropping new selections. Navigable rule-broken local Draft starts can be requested, while returned drafts must still pass strict validation. Combined browser verified canceled and confirmed replacements, local queue request interception, stale return rejection, correction, reload and busy-picker retry. Separate local inbox tests 2/2 pass. The editor opens this from Scene disclosure, preserving the larger stage; no actual third-party agent or hosted service was contacted in testing. Local private inbox and manual packet export/import are implemented; hosted adapter/worker/publisher still needs Josh's local setup and actual real roster review of the resulting draft.

## Latest timeline and saving repair

Freebuff 12:13 finding 2 and Terra's actual browser audit reproduced excessive repeat-key saves, absent close warning while writes were blocked, and incorrect dense timeline snapping. With the old editor, a deliberate press plus ten repeats delivered to the same refocused marker generated ten rows; the old marker was destroyed during rebuild. Now a deliberate arrow press retains focus after rebuild, ignores repeats, and creates one undoable revision. Every subsequent deliberate press and Undo still saves a new version. The real Chromium regression blocked an IndexedDB write transaction, queued two edits, observed the actual browser beforeunload confirmation, canceled reload, released the transaction, and verified both writes, unchanged history, and exact reload/switch identity. Once writes settle there is no warning; it is not a flush guarantee and history is never pruned. Quick Jabs release at .200 seconds now selects impact rather than jab_start .166667, with nearest key, deterministic equal-distance tie and unchanged 80 ms snap range. Both desktop and phone browser tests passed. Full check: 739 tests/132 files; independent [Sol actual Chromium pass](https://github.com/JoshCLWren/suplex-saga/issues/620#issuecomment-8196080024) on `fc659b20`. The Agentastic test audit and game import recovery are also integrated; see below.

## Agentastic coverage audit

[Agentastic 12:32 audit](docs/local/agentastic-1229-1232.md) corrected and independently [reviewed by Terra](https://github.com/JoshCLWren/suplex-saga/issues/622#issuecomment-8196088284) at `0f20881b`: 16 additional tests, covering interpolation, gesture capture/corner mapping, unkeyed insertion and snapping, protected-step deletion/span maintenance, draft history safety, catalogue/load and import rules, match selection and bundle sorting/schema exclusion. Only production-source change narrows the gesture-event type to the three fields actually consumed; no runtime difference. No move data, version or dist changes. Combined suite before game import recovery: 755 tests / 135 files, formatting pass.

## Game import history and corrupt-storage recovery

Freebuff 12:13 findings 3 and 5: same-status imports can replace a previous override; malformed raw storage makes otherwise available browser writes session-only. Now every replacement of an existing import asks consent, preserving earlier imported versions. Remove pops the active override and restores the preceding import, then the bundle if applicable. A stale tab with different stored history for the same move refuses to import/remove until reloaded; unrelated and malformed rows stay intact. Unreadable raw storage has specific warning, exact data backup and explicit reset; if the raw value changes before reset, back it up again. Unavailable storage and quota errors are distinct. Independently [reviewed by Sol](https://github.com/JoshCLWren/suplex-saga/issues/618#issuecomment-8196338749) at `78aff6d1`. The combined coverage test now accepts the history-list API while retaining exact malformed/unrelated row assertions and checking prior/new order. Full combined 759 tests / 135 files, formatting pass, merged at `492274c1`. No automatic draft promotion, silent removal or release.

## Contact-span editor and latest duplicate import audit

Under Scene → Contact spans, the selected outcome can now add, edit or delete named grip, press and support rules, choosing an actor/body part, mat/wrestler/ring target, optional metre offsets and named first/last keys. One edit is one draft/undoable save, independent per outcome. It does not pose a limb or infer a sticky anchor; adjust the actual limb separately. Invalid span references and reversed intervals are rejected, and Ready remains strict. Independently [reviewed by Terra](https://github.com/JoshCLWren/suplex-saga/issues/619#issuecomment-8196580595) at `f6881027`; merged into main at `99235911`. Actual contact quality on Josh's wrestlers needs the local visual check.

Agentastic 12:51 branch [79491e0f](https://github.com/JoshCLWren/suplex-saga/commit/79491e0fa332b01d303a9060ad2b4e4920538f0f) independently confirmed the import history/raw-backup problem class without browser evidence. Its duplicate implementation was not merged: main `492274c1` already contains our independently reviewed recovery with per-ID stale-tab protection, plus 759 checks and actual two-tab browser verification. Its alternate docs also incorrectly claim Ready export downgrades, clip history is append-only and hosted file editor build is available; retain the independently reviewed current guide instead. No source or data changes from the duplicate branch.

## Failed editor save recovery

Freebuff 13:00 finding 2 reproduced on actual Chromium: a failed final IndexedDB write showed Not saved, switching cleared it, and reload returned the older version without warning. Independently [Sol-reviewed](https://github.com/JoshCLWren/suplex-saga/issues/620#issuecomment-8197106799) repair `8f167308` retains unsaved exact snapshots in memory with a persistent Recover button across move changes and successful unrelated writes. Safe latest retry, exact recovery JSON download, and explicit discard confirmation are available; an older uncovered failure cannot be retried over newer work. Pending or unsaved work warns on actual tab reload/close. A successful later save which includes the failed version as its stored baseline clears that warning; a history refresh failure after durable write does not claim the data was unsaved. Actual disposable-browser tests passed all of these, including real beforeunload cancellation, retry/reload, recovery export, intermediate recovery and discard. The separately reviewed Ready handoff and discrete timeline retime remain intact. Merged into main at `ba6cebc`. No new history store, cap, automatic discard or release.

Freebuff 13:00 finding 1 is a narrow hypothetical simultaneous localStorage interleaving between game import tabs; the prior stale-tab tests already cover actual observed outdated-state and consent races. No concurrent loss was demonstrated. Do not introduce a new locking/storage architecture for this unproven scenario; revisit only with concrete reproduction or owner direction.

## Held prop span editor

Scene → Held prop spans now adds, edits and deletes existing-catalogue items for either wrestler and hand, with first/last named poses and optional chest-relative direction angles at named keys. Each edit commits one draft/undoable save; no poses, other outcomes, contact rules, game art or schema rewrite. The exact lane `a937a345` was independently [reviewed by Terra](https://github.com/JoshCLWren/suplex-saga/issues/619#issuecomment-8196998583). Source checks (768 tests / 139 files), actual reference Chromium two-pane rendering and create/edit/angle/delete/Undo/reload at desktop and phone sizes passed; actual roster grip and weapon alignment remain local. The weapon catalogue was extracted unchanged from the roster to avoid bundling the legacy renderer. Merged into main at `ba6cebc`; no new hosted release.

## Ready handoff (local only)

The explicit Ready click validates and saves that exact version before handing it to the private loopback inbox, indexed by a content hash. Same content is idempotent; distinct Ready versions keep separate immutable receipts. Draft edits, Undo, restoring and importing do not enqueue anything. The queue records the clicked snapshot even if another edit follows, and its obsolete completion cannot claim the current Draft or another move was queued. Failed saves cannot enqueue; failed queue leaves the Ready file saved and retryable. The hosted or LAN editor can only save locally and export; there is no hosted release adapter or automatic agent execution, repository write, publish, or merge. Independently [Sol-reviewed actual Chromium](https://github.com/JoshCLWren/suplex-saga/issues/620#issuecomment-8196613091) at `b135688d`; see [Ready handoff instructions](docs/editor-ready-handoff.md). Merged into main at `99235911` after hosted checks passed. Combined full suite passes 764 tests / 138 files plus both explicit local clip-inbox tests. Real temporary-inbox Chromium verified exact queued bytes, idempotence, failed-save refusal, retry, Undo/reload and the old Ready receipt race. Real roster review and a user-selected release receipt remain required for actual move release.

## Latest editor repair batch (Freebuff 11:48 report)

The preceding game integration is landed on main at `20e996eb` (725 tests green). In main at `c13806d2`, the four reported problems have reproduced regression cases and separately reviewed repairs:

- Inserted steps now inherit the destination easing rather than the source easing, preserving motion on both sides (`e1dbff73`, independently reviewed by Luna).
- Rotation maintains the correct pair geometry for size-dependent poses, including all size overrides (`e03e578d`, [Terra pass](https://github.com/JoshCLWren/suplex-saga/issues/619#issuecomment-8195294294)).
- Step insertion and quick presets preserve actual pair size contexts, override poses and other wrestler geometry (`81f6e894`, independently reviewed by Terra).
- Local-only structurally editable drafts with rule failures reopen, display a warning and remain editable; Ready and game validation stay strict. Unsafe or unreadable revisions are preserved and shown disabled, not deleted. Both reopen and explicit Restore validate the original saved status; older usable history can still be restored (`ad5d575f`, [Sol pass](https://github.com/JoshCLWren/suplex-saga/issues/620#issuecomment-8195394268)). The initial unsafe-history repair was rejected by Sol and replaced by this verified successor.

The first three lanes were independently reviewed together at `81b8a18e` ([Terra pass](https://github.com/JoshCLWren/suplex-saga/issues/619#issuecomment-8195389313)); the final draft recovery integration preserves the same pair sizing callbacks and easing. Combined typecheck/lint/test pass: 132 files, 739 tests; actual reference Chromium saved-history regression and full editor harness (rotation, dual view, direct drag, sticky grip, import, Ready/export, restore and reload) passed. Final independent review and hosted checks passed before merge. All 92 move files remain drafts; no automatic promotion or history cap. Actual roster, actual phone hardware, and real polished moves remain unverified. No version or dist changes in this batch.

## Dot integration evidence

Prior exact code checkpoint `1aed6d4a`, subsequently synced main to `55b90b31` and retargeted via `26a1959a` (CI green for main 167f12c0). All 703 tests passed, pinned formatting passed, synthetic Chromium exercised both view axes, body controls, rotation cancellation/undo, six pose presets, import/corrupt-history recovery and exported file playback. Latest main documentation/scripts `ae119d62` synced at `2e046149` without replacing reviewed source. Sticky lane `d2ec941f` independently [approved by Sol](https://github.com/JoshCLWren/suplex-saga/issues/619#issuecomment-8194657499) and merged as `6a1a1978`. All 707 tests across 125 files passed and pinned Prettier passed all 39 changed code paths relative to main. The exact six sticky-lane code blobs are the only code changes since the previous reviewed integration; no dist/package or background-agent files differ from main. Review receipts: timeline [Terra](https://github.com/JoshCLWren/suplex-saga/issues/619#issuecomment-8193968467), rotation [Terra](https://github.com/JoshCLWren/suplex-saga/issues/619#issuecomment-8194307981), import [Sol](https://github.com/JoshCLWren/suplex-saga/issues/620#issuecomment-8194138044), presets [Terra](https://github.com/JoshCLWren/suplex-saga/issues/619#issuecomment-8194199374), direct body [Sol](https://github.com/JoshCLWren/suplex-saga/issues/619#issuecomment-8194250653), dual views [Sol](https://github.com/JoshCLWren/suplex-saga/issues/619#issuecomment-8194298675). All 92 production move files remain drafts intentionally; Ready fixture playback verified, actual Josh-polished old and new moves still need verification. Combined synthetic browser passed sticky drops and following moving body targets in both panes, independent undo of attachment and target movement, plus previous regressions. No new version or dist built by Dot in this sync.

## Game move-file acceptance follow-up

Verified against the landed editor: game loader read all 92 bundled JSON move files with zero invalid/rejected records. All 92 are drafts by design; drafts are hidden from matches and a Ready move imported through the normal game UI is selectable and played through the file poser. An imported draft can replace a Ready move of the same ID only after explicit confirmation. Remove an import to reveal its bundled version, or remove a unique import entirely; invalid JSON or missing outcomes leave the previous Ready intact. Older asynchronous reads cannot overwrite newer imports or resurrect removed ones. Synthetic reference pair playback covered all three outcomes; a complete 390×844 phone reference match finished 12 turns with 972 actual file-renderer frames. Real roster art, real physical iPhone behavior and Josh's actual polished existing/new moves remain unverified. Do not auto-promote production moves to Ready.

Sound lane `b0d894e4` (Astra, independent [Terra pass](https://github.com/JoshCLWren/suplex-saga/issues/618#issuecomment-8195003973)) merged at `e61d77fc`: authored hit/miss/block cue survives actual one-shot impact dispatch; no damage on whiffs, legacy/null cue fallback kept. Existing sounds only; rope uses a softened lower-pitch hit and whoosh the existing miss cue. No asset, visual height, animation or category rewrite. Full approved lane 719 tests/126 files passed.

Props lane `60284163` independently [approved by Sol](https://github.com/JoshCLWren/suplex-saga/issues/618#issuecomment-8195038281) and merged at `76ce67c1`. Editor and game share the authored prop sampler and art: same grip (left/right/both), chest-relative orientation, named time span and teardown. Actual Chromium pairScene pixel checks with reference bodies independently showed no prop before/after the span, visible prop during hit, miss and block and correct rewind; focused 14 tests (including rotation and disposal), author full suite 708 passed. No new art or legacy fallback. Actual props on painted roster and whole real match remain local. Import recovery lane `c4f084a1` independently [approved by Sol](https://github.com/JoshCLWren/suplex-saga/issues/618#issuecomment-8195120636) and merged at `c6f98725`: confirmation for effective Ready (bundled or imported), recoverable removal, stale-read generation protection, corrupt/damaged rows retained. Chromium file chooser confirmed deny/accept/Remove/reload and delayed reads. Actual local reference phone career ran 7 turns / 798 file-renderer frames and 92 bundled loaded / zero invalid. Author 712 tests passed. No auto-promotion, history pruning, or asset changes.

Final combined exact source `c6f98725`: 128 files/725 tests, pinned Prettier all 21 changed code paths, full synthetic editor regression (drag, rotation, both panes, sticky, import, history and Ready), and actual reference pairScene props all outcomes/spans/rewind passed. Main base `b1ad1784` unchanged. Keep every saved version per Josh's plan. Do not add a 40-version cap or silently prune history; recover corrupt entries without deleting them. Import persistence is not permission to discard or publish draft edits. No actual-model release claim, version bump or dist regeneration by this branch.

## Latest Agentastic visual/content audit (12:13 Central)

Terra independently confirmed the reported content observations. Camel Clutch is intentionally the restored pre-extraction placeholder, not the extracted 4.4-second clip. The raw extraction has head targets; the old authored landmarks and new clip timing differ, so compare the actual local clip and map named landmarks before changing it (see `docs/extraction-integrity-618.md`). No hand-fixing converted poses to guess the motion. Quick Jabs has a single authored jab despite its plural display name; Kneeling Side Slam has an authored crouch/naming concern. These are draft polish decisions for Josh, not format/checker failures. No move data or names were changed in response. Keep all drafts and local recordings intact.

## Documentation reconciliation

Freebuff 12:42 audit of the merged source found stale feature descriptions; the corrected documentation at `0a30e4fd` independently [passed Terra review](https://github.com/JoshCLWren/suplex-saga/issues/622#issuecomment-8196418771). The game loads Ready files and paints authored props; architecture notes describe existing dependencies and actual checks, file format notes and editor feature list match implemented behavior, and local clip-result conditions are accurate. No new source changes. Manual contact-span metadata now has a dedicated Scene form on main; prop angles remain authored separately.

## His feedback to remember

- "This is genuinely hard to use." Dots that vanish between steps, pinned limbs, typed degrees and many views all
  hurt. Prefer direct grabbing and one-click poses.
- His body slam: the taker goes head down in front of the lifter, then tips over flat onto his back, face up, head by
  the lifter's feet, with no half twist. Legs stiff like a plank. Wrestlers help each other ("post"); only a knocked
  out man is dead weight.

## The editor

- Running: http://127.0.0.1:8010/file-editor, user unit `move-editor`, folder `../suplex-saga-editor-live`
  (branch `dot/owner-timeline`, which is now part of `main`). To update it:
  `cd ../suplex-saga-editor-live && git fetch && git checkout -B live origin/main && systemctl --user restart move-editor`,
  then F5. `pnpm build` is not needed; the server bundles.
- Code: `tools/moves/editor*.ts`, page `tools/move-editor/file-editor.{html,css}`, server
  `tools/move-editor/serve.mjs`. Posing: `src/scenes/three/fromFile/`. Format and checker: `src/data/moveFile/`,
  guide `docs/move-file.md`, moves in `moves/*.json`.
- A man's body turn is three numbers: `facing`, `pitch`, `roll`. Changing two between steps looks like a twist.
- **His drafts live in the browser** (IndexedDB, per port). A saved draft hides changes to `moves/*.json` until he
  clicks "Open bundled version" (shown after F5). To fix his draft and keep his timing: Export JSON (lands in
  `/mnt/bigdata/downloads`), edit, load with Open JSON. Export and Ready refuse a draft that breaks a rule.
- Commands: `pnpm check`, `pnpm format:check`, `pnpm move:check`, `pnpm move:strip <id>`,
  `pnpm move:from-clip <id> [--compare]`, `pnpm dev` (game on http://127.0.0.1:8000).

## Agents running without anyone

Read `docs/agents/background-agents.md`. Short version: `suplex` (status), `suplex stop`, `suplex start`,
`suplex watch freebuff|agentastic`, `suplex help`. Dot is prodded every 10-15 minutes; Agentastic (no sandbox, Josh's
choice) and Freebuff loop; all stop after 12 hours, so about 10 tonight. Capy was given one job by hand. agy is out of
free usage until about January 1. Mistral Vibe needs a paid plan; the gemini CLI is dead.

## Latest actual end-to-end reference proof

Terra's latest reference phone career loaded all 92 bundled move files, zero invalid; 25 contain posed hit results, 67 are empty drafts rather than load errors. Completed 14 turns / 1122 actual file-renderer frames at 390×844 on `3afbd24`, and authored props appeared only within the expected spans. Main sync `b6fff36` changed no game source, and actual title import history also passed there. This is not a claim that all 92 moves are playable (all production files remain drafts), nor actual roster/physical-phone proof.

Blind clip drafting: a 28-frame synthetic reference-rig clip (0.000–1.350 s) was attached to a valid motionless starter in the actual editor and queued through a private local inbox. Offline CLI unpacked the exact GIF/JSON; independent Sol, seeing only guide, schema, starter and extracted frames/timestamps, produced a 19-key hit-only Draft that passed the strict checker. The CLI packed the matching result; actual Load local result imported it, byte-identical export, Undo to the exact starter, reload and identical re-export succeeded. Result visually resembles the input, but fist depth, receiver recoil, chamber hand and small hip/arm shifts differ. A single reference angle cannot establish hidden depth or true contact. No Ready, real roster, hosted worker or release was claimed.

Agentastic [13:11 visual report](https://github.com/JoshCLWren/suplex-saga/commit/d97f504454cb97da5bac63050558f831c1ceb50d) confirms Quick Jabs has one jab; Iron Forearm and Knife-Edge Chop look too much like bent elbow/push on reference bodies. Knife-Edge and Blaze share exact impact pose values, but full hit counts are 16 versus 12, so the entire clips are not identical. These are Josh's visual draft-polish choices; no hand-edit or rename.

Freebuff [13:21 report](https://github.com/JoshCLWren/suplex-saga/commit/f53f2ffcc8967f907a9bd046580e7e71e52b6e2b) was inspected: findings 1/2 (failed edit recovery and wrong history-refresh status) already fixed and merged; finding 3 (hypothetical simultaneous localStorage interleaving) stays deferred without actual reproduction; finding 4 (unsaved prop form values lost on unrelated edits) is repaired in both contact and prop panels. Independently [Sol-reviewed](https://github.com/JoshCLWren/suplex-saga/issues/619#issuecomment-8197486089) at `24453541`, merged into main at `fd7125ec`. Unsubmitted form values survive unrelated same-move edits and retimes; switching the selected span asks before discarding pending fields, while switching moves/outcomes discards them with a warning. No pose or stored move data changed.

## Latest Agentastic audit (13:32 Central; merged)

[Original report f4a6151a](docs/local/agentastic-1229-1332.md) identifies a concrete head/hand detail-control failure on structurally editable but rule-invalid local Drafts: strict game validation rejects an otherwise repairable edit. The independently [Terra-approved](https://github.com/JoshCLWren/suplex-saga/issues/619#issuecomment-8197771679) repair `be3fe201` is merged into main: head pose and hand-detail edits now use the editor’s navigable Draft boundary, not strict game validation. Invalid-rule but structurally valid Drafts remain editable only in the editor; malformed/out-of-range edits and unsafe timeline structure still fail. Strict Ready, export and game validation are unchanged. Actual reference Chromium changed head/fingers, saved/reopened the rule-broken local-only draft, and verified Ready/export refusal. Drag commit coverage corrected to use only the actual captured pointer coordinates and original pane geometry (type-only source narrowing), independently [Sol-reviewed](https://github.com/JoshCLWren/suplex-saga/issues/622#issuecomment-8197756455) at `6486ac55` and merged into main. The remaining game/menu and checker coverage was corrected and independently [Sol-reviewed](https://github.com/JoshCLWren/suplex-saga/issues/622#issuecomment-8197894322) at `0681b759`: dynamic checked-in inventory (allows future Ready transitions and additions), selectable Ready moves and hidden Drafts, deduplicated known moves, checker rejection and shortest-arc/math tests. The source change narrows the knownMoves input type to the fields it already consumes, with no runtime menu change. The original Agentastic test-only claim of 785 tests was on its branch; the corrected three-lane integration has 787 tests / 143 files and actual draft-detail browser proof. All three corrective lanes are merged at `bb39a814`, with 787 hosted checks green including the phone playtest; no production move edits or new release. No move data, release or hosted claim.

## Latest span navigability and documentation audit

The independently [Sol-reviewed](https://github.com/JoshCLWren/suplex-saga/issues/619#issuecomment-8198448939) repair `446ae9b2` extends the existing editable-Draft structural boundary: duplicate contact or prop IDs within their separate namespaces and duplicate, dangling or out-of-span named prop angles are unsafe to navigate. These malformed revisions remain preserved and disabled in history, older usable Drafts can reopen, and forced Restore/import cannot bypass the same guard. A structurally valid Draft can still be repaired even with semantic rule errors; Ready/export/game stay strict. Full combined local check: 791 tests / 144 files, pinned formatting pass; actual reference Chromium verified older Draft reopen, unsafe history retained, forced Restore and unsafe import refusal. Merged into main at `2b007705` with 791 hosted checks green (previous hosted main `bb39a814`: 787). This does not constitute a new hosted release.

Documentation-only reconciliation `6e035bb2` independently [reviewed by Terra](https://github.com/JoshCLWren/suplex-saga/issues/622#issuecomment-8198455910) preserves exact current implementation boundaries, reported evidence and historical statuses. No source or move data beyond the narrow span check was changed.

Agentastic [14:01 report](https://github.com/JoshCLWren/suplex-saga/commit/dd81c4cfdff23610c61f8cf750810a361432d7ae) reports visual-read observations from the locally rendered real roster: Snap Chop (`blaze_chop`) and Knife-Edge Chop look like a straight hand placed on the chest rather than an arcing chop; Quick Jabs still looks like a single short thrust. These are subjective strip observations for Josh's draft polish, not evidence of extractor or game loader failure. Source inventory remains 92 files, 25 posed and 67 empty Drafts; 17 sampled clips were integrated, two parked, not 19 integrated. The two chop impact poses match but the full pose counts differ (16 versus 12); do not call the whole clips identical. Camel Clutch remains the pre-extraction authored placeholder pending the local landmark comparison already documented. No pose, name, art or Ready status edits.

## Latest authoring controls (merged)

Files / steps → Step name and easing now renames the selected key or chooses incoming easing from the schema enum. All references in that outcome (impact, held pose, contact/prop spans, angle IDs and size overrides) update atomically; body poses, times and other outcomes do not change. The first key has no incoming motion. Invalid/duplicate names are refused; one applied edit is one Draft/undoable revision. Unsent same-key fields survive an unrelated retime. Independently [Terra-reviewed](https://github.com/JoshCLWren/suplex-saga/issues/619#issuecomment-8198831653) at `8a1ec30a`; actual reference Chromium verified referenced rename, rejection, one save/Undo, reload and phone easing.

Move rules now edits the existing move display name, category and typed match rules without changing stable ID or any posed outcome. Rules valid structurally but inconsistent semantically remain an editable Draft, with actionable rule warning; Ready/export/game validation stays strict. Independent [Sol review](https://github.com/JoshCLWren/suplex-saga/issues/620#issuecomment-8198832608) at `627ccdd6`; actual reference browser checked one Undo, preserved pose/key data, reload/name, phone rule dialog and strict release refusal. Outcome metadata lets Josh edit held/impact pose, impact sound and both endings; a held pose requires release keys and hit impact cannot be cleared. Each edit is one undoable Draft change; positions describe the end state, not body posing. Independently [Sol-reviewed](https://github.com/JoshCLWren/suplex-saga/issues/619#issuecomment-8198911890) at `ced50b51`. Start hit on an existing Draft without a hit copies one explicitly selected source pose and matching size corrections only, preserving target identity, rules and any other outcomes; no hit/impact is invented and the starter stays incomplete Draft. Independently [Sol-reviewed](https://github.com/JoshCLWren/suplex-saga/issues/620#issuecomment-8198927667) at `67c9fc75`. Combined local `pnpm check` 804 tests / 148 files, pinned formatting and file-size checks. Actual combined reference browser passed all legacy drag/Undo/history/reload/Ready/viewport, contact/prop, outcome metadata clear/deletion/final-hold refusal and phone layout; targeted tests passed key references/one save, existing rules/strict gating, and a dynamically selected empty roll-up Draft start preserving identity, cancel/Undo, phone reload, adding a second step and strict export. These four controls are merged at `ee60f950` and included in repository release 0.111.0. They improve manual content authoring, not automatic validation of wrestling motion. No production moves, Ready promotion or hosted release.

Capy owns readiness/release work separately; actual Kojiro/Tane and Darius reference/real-model proof belongs to the local workers. No visual approval of production moves is claimed for these source or reference-rig tests. Josh remains the visual content judge; do not duplicate local readiness work.

## Body Slam reference draft (separate branch, not accepted animation)

Josh's supplied GIF was inspected across all 287 frames, alongside the archived written reference now in main `docs/references/wrestling-move-descriptions.txt` (the entry “Slam, Body, basic” matches the cooperative post, inverted carry and back-first drop intent). A separate [reference-based draft `ecf16ae9`](https://github.com/JoshCLWren/suplex-saga/commit/ecf16ae99a4a8239bb72cc91027a4fe53f746c7e) adds `moves/body_slam_reference_draft.json`; original `body_slam` bytes remain untouched. Original hit key timing/ease, outcomes, impact, rules and endings are preserved; the new hit body poses and contact spans attempt the post, leg-braced inverted carry and downward back-first throw near the lifter's feet. Miss/block copied unchanged, not visually verified. Strict checker passed and independent Terra judged the file safe to share as a Draft only. Reference rig clipping still reaches about 18 cm of overlap during carry and the movement reads too rigid; actual real-roster rendering and Josh's visual acceptance are not established. This separate Draft is not merged, Ready, released, or approved as motion. No source/production move edits in the documentation sync.

Current work: prior editor/test repair lanes and selector source are independently reviewed and merged. Capy still owns readiness #644 (PR #653 exact reviewed head changes requested); selector #645 remains open only for actual cold roster preview, and actual Kojiro/Tane/Darius visual proof remains #646 as the local coordinator specifies. Reload regression, clip preview and plan audit are now complete; actual real roster, hosted adapter and Ready move polish remain. The four previously listed old branches are ancestors of current main; no additional merge needed. Do not duplicate these assignments or claim accepted motion.

## Unchecked

- A full real-roster match and hosted copy of 0.111.0 remain unchecked; Capy verified the body-slam preset/drag case on actual models at desktop and button viewport presence on phones.
- 19 old-animation extractions were audited; 17 integrated with raw poses and authored contact/key names preserved, two parked for incompatible timeline landmarks. See `docs/extraction-integrity-618.md`. Actual model appearance still needs review.
- Five moves have clip setups but no extracted Blender clip in the supplied GLB: leg drop (27 authored hit poses), running big boot (24), sidewalk slam (46), stomp (22), superkick (20). Each already has authored animation and an impact; do not call them missing moves.
- Freebuff/agy findings acted on through the reviewed lanes below; Agentastic's additional test-only audit remains separate.
- `career` playtest was flaky once on a slow machine.
- Other old open pull requests (Blender strikes, faces, match stage) predate the editor work.
- Disk `/` was 90% full: `/mnt/extra/josh/local-factory/gc.sh`.

## Codex model-quality comparison

Josh clarified the selected OpenGame source models look good; in-game degradation and slow loading are the problem, not replacement art direction. OpenGame MCP added globally and verified. Declan source versus exact packed asset offline comparison: `/tmp/suplex-model-comparison/comparison.png` (source left, packed right, same camera/light/height, different native rest poses). Source ~11 MB, 4096 color plus 2048 normal/ORM; packed ~266 KB, one texture. Conversion strips normal/ORM and shrink further reduces texture/mesh. Evidence recorded on existing issue #613. This is an offline asset comparison, not actual game-renderer acceptance; in-game comparison and load timings remain outstanding. No assets changed. Usage checker: `python3 ~/.local/state/suplex-coordinator/usage.py`; latest five-hour remaining 79%, so pause additional paid workers under the stated 80% threshold.

Follow-up comparison uses production `paintModelSheet`, `Poser`, `loadMen`, packed bytes and `style.light` in a standalone Three.js browser harness: `/tmp/suplex-model-comparison/runtime.png` and runtime.{ts,mjs}. Desktop 256x224 versus phone 128x112 extracted actual idle sprite; full-material source beside it under game lighting. Source native rest pose differs; this is the real sprite pipeline, not full game UI or move pairRenderer. No game code or assets changed.

Josh reports selector unusable and moving shadows before character bodies, with serial appearance. Tracked separately as #644 (readiness/loading) and #645 (selector usability). Capy received #644 through existing desktop app bridge and visibly began working; instructed to check claims, reproduce cold load, preserve quality, use bounded fetch/decode concurrency and safe shared rendering, provide browser evidence and PR for independent review. Selector #645 cross-linked on #644. No runtime fix by Codex yet.

Visual proof pair chosen by Josh: `kojiro-sakamoto` and `tane-whakatau`, verified through OpenGame MCP (both rigged, source ~10 MB each). Follow-up tracked at https://github.com/JoshCLWren/suplex-saga/issues/646. Preserve source materials/detail; evaluate before broad conversion.

Visual proof casting follow-up: Darius Mistry (`darius-mistry`) is Josh’s referee candidate; managers can use any otherwise eligible character. Recorded on #646 and in decisions. No models or runtime changed.

Marcia Dunkley (`marcia-dunkley`) added to #646 as Josh’s cop visual candidate. Existing non-targetable eligibility restriction needs resolution before assigning chase/combat behavior.

## Playable full-source local exhibition

Local demo http://127.0.0.1:8130 served by systemd user `suplex-fullres-demo`; scripts `/tmp/suplex-fullres-demo/{serve.mjs,boot.ts,models.ts}`. Original Kojiro/Tane, Darius referee, Declan manager. Source geometry/materials/textures intact; runtime bone alias/root rotation, no shrink/conversion. Production game bundled in memory with demo-only resolution/loading/boot overrides, isolated save key and validated exhibition Body Slam fixture. No production move promotion. Desktop automation completed 8 player turns to defeat with no page exception; screenshots match.png/end.png. Visible Firefox opened for Josh; he explicitly requests visible browsers for further work. NPCs have only basic stand/crouch poses; phone/landscape and broader moves remain unverified. Ref PNGs for Josh’s own converter test: ../suplex-saga-art/conversion-tests/referee-standing.png and referee-standing-white.png. Convert3D reports his GPU unsupported; no conversion produced.

Demo move follow-up: all92 source JSONs checked using readMove with Ready on a copy; only Body Slam, Camel Clutch and Top Rope Splash pass full outcomes. Those3 are enabled in demo roster; no production promotions. Visible Chrome now open and at player_menu; /tmp/suplex-fullres-demo/visible.mjs controls it and leaves it open for Josh. Clutch/splash keep down-foe requirements. Legacy clip pairs exist separately; not enabled through draft bypass.

Josh’s pasted archived wrestling move descriptions are saved verbatim in `docs/references/wrestling-move-descriptions.txt`, including aliases, variations and original capture header. Use as move-authoring reference; historical descriptions are not visual approval. The reference GIF is `/tmp/suplex-fullres-demo/reference.gif`, with MP4 copy and Video Understanding inspection of lift/landing.

## Agent coordination refresh

Checked actual visible Dot thread: 4/4 slots on empty start, existing rules, outcome metadata and key metadata/easing; two lanes ready for independent tests. Capy visibly working #644 readiness with full-check rerun, not stalled. Agentastic actively adding tests; Freebuff reviewing saving/import. Corrected stale priorities in source + installed `nudge-dot` (bash -n passes); sent Dot current priorities, shared reference GIF and requested per-slot delivery/blocker report. Demo legacy-rig/floor bug remains unresolved; Josh rejects current move quality. Do not call demo or animations accepted. No new paid workers. The editor authoring-controls source batch is merged with 804 hosted tests green; the subsequent v0.111.0 repository release built and was merged by Josh, but its own CI stopped on the dist/ release-branch guard before tests. Hosted deployment remains unverified. Agent prompts now keep Capy on #644, Dot on authoring/3D quality, Agentastic on targeted tests and visual audits, and Freebuff on independent review/data-loss/docs checks.


## Latest editor file recovery and regression coverage (merged main)

The separately [Sol-reviewed test lane](https://github.com/JoshCLWren/suplex-saga/issues/622#issuecomment-8199256164) `6fe5628f` adds 14 regression cases across 14 existing test files, with no runtime changes. The [Terra-reviewed file recovery lane](https://github.com/JoshCLWren/suplex-saga/issues/620#issuecomment-8199268108) `86b1a3e5` prevents an older asynchronous Open JSON read or error from replacing the latest deliberate file/move selection, and lets an editable rule-invalid Draft be backed up separately without weakening strict Ready/export/game validation. Combined integration `bab72c07`: 819 tests / 148 files green locally, typecheck/lint/file size and pinned formatting green, actual reference Chromium confirmed newest open wins, deliberate selection cancels older read, stale errors ignored, retry and draft backup. No production move changes or version/dist changes. Merged main `39cdcce6` after all 819 hosted tests passed. Repository version remains 0.111.0; this source merge does not certify hosted publication or visual approval. Agentastic report `6aa52435` duplicates the earlier weaker file-selection guard (file-ticket only, not catalogue choices or stale errors). The stronger reviewed implementation is already merged; do not adopt the duplicate. Selector #645 was a separate claimed Dot lane, exact `36e1263e` [independently passed by Terra](https://github.com/JoshCLWren/suplex-saga/issues/645#issuecomment-8199452158), integrated at `e59b5b3f` and merged main `a398edfd` after 819 hosted checks passed. Dot released the claim ([receipt](https://github.com/JoshCLWren/suplex-saga/issues/645#issuecomment-8199697144)); source work landed, issue remains open only for actual roster validation. Repository remains 0.111.0; no new hosted release is claimed. 421 to 48 items per page; real reference Chromium at 390×844, 844×390 and 1280×800 passed modal/search/pagination/no-match/focus/Escape/Back and identity preservation without horizontal overflow. Combined 819/148 local tests green; pinned code formatting passed (index.html pre-existing format mismatch, HTML excluded from repo gate). No actual cold roster preview verification; keep #645 open and Capy #644 untouched. The real roster and hosted checks below remain.


## Restored move display label (merged main)

Latest Freebuff race report describes behavior already repaired by the merged Open JSON guard; no duplicate patch. Its follow-up `1adf` is merged. Independent [Sol review](https://github.com/JoshCLWren/suplex-saga/issues/620#issuecomment-8199891870) passed exact `f8015093`: restoring a saved revision immediately updates the displayed move name in the picker while preserving move identity, Undo and reload. Combined `5ae1b297` passed 819 tests / 148 files, pinned formatting, and actual reference Chromium restore-label script (restored name and picker both First body slam; Undo/reload PASS). Merged main `6666cfda` after 819 hosted checks passed. Source-only, no move/selector/Capy/asset/version changes; repository remains version 0.111.0, no new hosted release claim. Separate Body Slam reference Draft remains linked to local #646 ([receipt](https://github.com/JoshCLWren/suplex-saga/issues/646#issuecomment-8199727261)); real roster visual acceptance remains pending.


## Latest reference game and separate German Suplex draft

At integration `d29449a4` (source identical to main `6666cfda`), actual reference Chromium ran through the game title Import and selector, all three file outcomes, and a complete 390×844 match (10 turns, 943 finite file-renderer frames, end result and map, no page errors). All 92/92 bundled files validated: 25 posed Drafts, 67 empty Drafts; none promoted to Ready. The real roster/phone and hosted adapter remain unverified.

Separate [German Suplex reference Draft](https://github.com/JoshCLWren/suplex-saga/tree/da26301581f7ab27243d4e7e676e6a08468b90b4) preserves the original source file unchanged and its 44 named timings/easing. Strict checker passed and independent Terra judged safe to share as a Draft only. Reference clearance improved, but bridge is compressed and sustained grip overlap reaches about 15 cm, recovery overlap about 17 cm. Actual model visual acceptance is pending. Agentastic's 14:58 real-strip report notes Quick Jabs needs a design decision (single jab vs name) and Kneeling Side Slam still has a content mismatch. Do not edit originals or auto-promote. The separate Body Slam reference Draft and its local receipt above are unchanged.

Capy loading readiness PR #653 is green in CI but [Sol requested changes](https://github.com/JoshCLWren/suplex-saga/issues/644#issuecomment-8200173633); Capy owns that repair. Do not duplicate or call cold roster preview resolved. Repository remains 0.111.0; no new hosted release is claimed.


## Independent editor-to-game proof and latest work

[Sol's independent actual Chromium receipt](https://github.com/JoshCLWren/suplex-saga/issues/622#issuecomment-8200560583) on main `6666cfda` exercised the whole editor-to-match route: two-range joined test move, 11 hit keys, independently created miss/block outcomes and edit, four revisions, exact reload, byte-identical private inbox, strict checker, actual imported renderer on all three outcomes, and complete phone-sized 19-turn match with 737 finite file-poser frames, zero page errors or offscreen buttons, return to dojo. These are reference rigs/browser dimensions, not Josh's real-model visual acceptance or physical phone/hosted proof; no production move promotion. Freebuff's 15:04 report reproduced stale-tab behavior; reviewed repair and offline strip merged main `977ad0a0`, restored picker label previously fixed on main `6666cfda`. Separate Snap Chop Draft is available for actual review, not promoted. Capy readiness assignment is unchanged; avoid duplicating source work.


## Offline reference strips and Snap Chop (merged source)

[Terra independently passed](https://github.com/JoshCLWren/suplex-saga/issues/617#issuecomment-8200649576) offline reference strip exact `4bf2508e`, integrated `0ba0e346`. `pnpm move:strip body_slam --reference all small huge` generated one SVG for hit, miss and blocked under `node_modules/.cache/`; no model packs/WebGL/Chrome/network required. Uses same game poser and reference skeletal/capsule geometry; selected size classes affect file overrides, not actual mesh size. No clothing, props, ring or real-wrestler visual proof. Combined check 823 tests / 149 files, pinned changed code formatting green. The reviewed stale-tab repair is integrated below; combined source merged main `977ad0a0` with 823 hosted tests green.

Separate [Snap Chop reference Draft](https://github.com/JoshCLWren/suplex-saga/tree/f1fd4690) is [independently safe to share as Draft only](https://github.com/JoshCLWren/suplex-saga/issues/646#issuecomment-8200650913); no promotion, no merge or original edits. Real model visual acceptance remains pending, as with the other reference drafts. Capy unchanged.


## Stale editor tabs (merged main)

Astra `ac3b03ed` [independently passed Terra review](https://github.com/JoshCLWren/suplex-saga/issues/620#issuecomment-8200700641). Integrated exact files at `ac9d475c` without overlap with reference strips. Atomic compare of the newest raw revision before append prevents stale writes and stale Ready handoffs, including damaged latest records; all saved versions retained. Actual combined Chromium multi-tab test passed atomic stale refusal, exact downloadable unsaved recovery, stale Ready blocked, reopened fresh tab saves, independent IDs, simultaneous same-ID writers (exactly one succeeds), damaged-head refusal and explicit reopen preserving history. Full combined check 823 tests / 149 files, pinned changed code formatting green; merged main `977ad0a0` after hosted check passed. The typed hosted store contract now requires atomic compare and append including damaged raw revisions, returning revision on save; the hosted adapter remains unimplemented/unverified. No production moves, Capy or original asset changes, repo still 0.111.0; no new hosted release claimed.


## Palm reach correction (merged main)

Exact Astra `184e42c1` [passed independent Terra review](https://github.com/JoshCLWren/suplex-saga/issues/617#issuecomment-8200786343), integrated `f8965b70`: the common poser now solves authored palm targets rather than applying a guessed wrist offset, including near-shoulder reachable poses, bent bind palms and true unreachable limits. Four focused reference tests cover both directions of size mismatch, normal/reachable and unreachable palms, forearm surface grip, twist/fingers without moving the target, loose wrists unchanged. Combined 827 tests / 150 files, four focused pass, pinned formatting and file-size green. Merged main `8920f30e` after complete hosted CI success (827 tests). [Sol's independent editor stress receipt](https://github.com/JoshCLWren/suplex-saga/issues/622#issuecomment-8200976635) confirms actual reference browser drag, Undo, save, reload through the folded guard with small/huge size selection; actual skin/gear and real wrestler visual acceptance remain local. No move data edits. Real skinned hand/forearm contact and pose quality still require actual roster visual verification on differently sized wrestlers; do not promote production Drafts or claim real visual acceptance. Capy unchanged.


## Game import reload regression (merged main)

Test-only Astra `1e87ee81` [independently passed Terra](https://github.com/JoshCLWren/suplex-saga/issues/618#issuecomment-8201162293), integrated exact three files `cfed72f2`. Actual combined reference Chromium at 390×844 confirmed a fresh game boot replays a previously stored Ready import into the real enabled 1v1 menu, then removing it restores the bundled Draft and hides it. Combined 828 tests / 150 files, pinned format green. Production code and move data unchanged; no actual real-roster or hosted proof. Clip preview repair independently passed and combined source merged main `369b3c41` with 829 hosted checks green. Capy remains separate.


## Clip-only preview repair and plan audit (merged main)

Sol `3e0d5dc2` [independently passed Terra](https://github.com/JoshCLWren/suplex-saga/issues/626#issuecomment-8201212117), integrated exact five reviewed paths in `d0dd944e`. Independent actual reference Chromium desktop 1280×800 and phone 390×844 passed preview/seek/step on an empty Draft before the agent creates any actual timeline; cancel/replace/reload, no invented keys, strict received draft and actual timeline preserved. Combined local actual browser also passed cancel, request cancel/export/queue, accepted replacement, stale rejection, return/reload, editable rule-broken start, strict return, busy picker clear/retry and clip-only stepping. Combined full 829 tests / 150 files and pinned format green; merged main `369b3c41` after hosted check success. [Independent plan audit](https://github.com/JoshCLWren/suplex-saga/issues/622#issuecomment-8201194837) records remaining actual roster/content/hosted obligations. Do not confuse reference rigs or a request/receipt with visual acceptance/publishing. No production move, asset, Capy or version/dist changes.


## Inner palm-clamp coverage (test-only, merged main)

Agentastic `196b04df` independently reviewed by Terra: exact new regression is `tests/poserPalmReach.test.ts` blob `d9426a4b`, adopted alone at `afff0897` without copying its historical report. Old solver fails by 5.64 cm against the 1e-5 tolerance; current merged solver passes all five focused tests, proving the already merged repair covers the inner reachable-palm clamp. Combined 830 tests / 150 files, pinned formatting, no new runtime defect or source changes. Test-only source landed main `d72046dc`. Freebuff 15:25 older findings about stale save/preview are resolved in merged source; its remaining real model/hosted evidence remains local. Capy loading readiness remains assigned to Capy as of 4 PM; no new actual cold roster proof. No new hosted release, repository still 0.111.0. Actual wrestler contact and Ready polish/phone/hosted publishing remain the outstanding tasks.


## Braced-limb sampling and visible-body fitting (merged main)

Sol's exact `4183dd79` [independent Astra PASS](https://github.com/JoshCLWren/suplex-saga/issues/617#issuecomment-8201680535), integrated `64006426`: render-only clamp samples conscious bracing against current body without feeding clamped poses back into fixed steps. Independent 101-sample rapid airborne stress reduced wrist maximum 15.21→10.00 cm, ankle 18.96→10.00 cm, head 8.71→4.04 cm (sub-mm fixed-length neck rounding); actual KO wrist 94.56 cm unchanged. Authored/held targets and planted sole unchanged, fresh/rewind deterministic, true KO context already fixed; do not infer additional brawl defects. No gameplay/rules/data edits.

Astra `ee521b2b` [independent Sol PASS](https://github.com/JoshCLWren/suplex-saga/issues/617#issuecomment-8201648442), integrated `adcc8631`: visible-body measurement filters hidden mesh ancestry and accessory-name ancestors (not unrelated ancestors), retains genuine skin despite names such as Gearhart/HairlessBody, preserves world-matrix transform. Reference synthetic skin measurement 0.18 m vs independent 0.11 m wrestler, rotated/translated palm contact within 2 mm; name filtering and percentile capsules are approximations, not real skin/gear validation. Combined 834 tests /151 files, 31 focused across five suites, pinned code formatting green; both source fixes merged main `8526a863` after 834 hosted tests passed. Actual combined Chromium size correction PASS: distinct automatic sizes, correction follows roster ID across roles, survives reload, explicit Auto resets both slots and removes storage. Both changes are reference/numeric, not real roster acceptance. #617 claim receipt 8201444166, [released](https://github.com/JoshCLWren/suplex-saga/issues/617#issuecomment-8201900480) after source merge; remains open for real model proof. Capy unchanged at head `5d30dc27`; no original asset changes.

Kneeling Side Slam [audit](https://github.com/JoshCLWren/suplex-saga/issues/617#issuecomment-8201484421): original v5 was intentionally renamed per #476 and does not actually kneel (lowest knee joint 14.2 cm); needs Josh to decide retain custom animation/name, authorize scoop with kneeling release, or distinct Book End-style move. No draft or source edit; Quick Jab separate owner-choice Draft successor `5795bb66` independently passed all nine reference size pairs ([Terra receipt](https://github.com/JoshCLWren/suplex-saga/issues/617#issuecomment-8201896465)); original untouched, 11 named timings/rules unchanged, impact gaps ≤0.56 cm, no >2 cm clip warnings, planted-foot error ≤1.26 cm. Small/small nearly locked elbow ~2.2° and tall receiver crouch still polish. Safe to share Draft only; no actual roster/art approval or Ready promotion. Actual roster/phone/hosted and Ready polish remain.


## Current game-load proof and assignments

[Independent Terra current production reference E2E](https://github.com/JoshCLWren/suplex-saga/issues/618#issuecomment-8201699362) at `3c6300ee` (main `d72046dc` identical program/moves/build) passed 92/92, all bundled Draft, actual title import/1v1 enabled, all outcomes changing finite pixels, 13-turn full 390×844 reference career fight / 1,082 finite live file-renderer frames, pin victory/result/map, no page errors/offscreen controls. Fresh browser import persistence/reload/removal restores bundled Draft. Old #618 claim released; new #618 claim [8201803653](https://github.com/JoshCLWren/suplex-saga/issues/618#issuecomment-8201803653) covers three empty Draft lanes only, separate owner-review candidates, not staged production moves. Freebuff 16:06 found no new save/reload fault. Real roster, physical phone, hosted private adapter and visual Ready selection remain. No new hosted release; repository 0.111.0.


## Current integration verification and separate move drafts

Main `8526a863` and integration `f0e80f5c` differ only in these two handoff/checklist docs; no finished source lanes remain to merge. Fresh `pnpm check` passed 834 tests / 151 files, typecheck/lint/file sizes; 774 available source/test/move/tool/config blobs exactly matched the integration tree; only the unused editor README and screenshot-sheet Python helper were absent locally. Separate Draft-only review candidates stay isolated, not duplicate production moves:

- [Quick Jab successor](https://github.com/JoshCLWren/suplex-saga/tree/5795bb665faf856102f0acbb1b4b403723305539), [Terra receipt](https://github.com/JoshCLWren/suplex-saga/issues/617#issuecomment-8201896465): all nine size pairs within 0.56 cm at impact, near-locked small elbow/tall crouch still polish; original file and timing unchanged.
- [Midnight Sleeper](https://github.com/JoshCLWren/suplex-saga/tree/5042a353f74f5bb768f22e565fc2365a8811ffd6), [Terra receipt](https://github.com/JoshCLWren/suplex-saga/issues/618#issuecomment-8202033815): strict hit/miss/blocked, held/release and endings; staged shoulder-support silhouette, historic deeper crouch/reaction not fully captured, one blocked ~2 cm hand/hand warning, mat error up to 2.2 cm, airborne sole/ankle discrepancy 7.5 cm. Real and size-pair fit unverified; original empty file untouched.
- [Spike DDT](https://github.com/JoshCLWren/suplex-saga/tree/d845d89e2726c69bc44c30489fb2e5b3de5c5b90), [Astra receipt](https://github.com/JoshCLWren/suplex-saga/issues/618#issuecomment-8202043492): strict staged 2.30 s 16-key hit-only reference, original untouched; nine warning intervals (up to 7 cm hand/upper-arm overlap, 8 cm recovery self-overlap), stiffness, additional outcomes and size/real fit outstanding.
- [Roll-Up `5852046b`](https://github.com/JoshCLWren/suplex-saga/tree/5852046b6f046f14415335ecec04034d2665c4b0) [Terra PASS as isolated Draft only](https://github.com/JoshCLWren/suplex-saga/issues/618#issuecomment-8202116390): hit-only, 21 warning intervals up to 10 cm, folded cover/release need actual mesh polish. Existing game pin dispatcher checks exact original `roll_up` ID, not this separate draft; no actual game pin claim. [Cross Armbar rough `4ac81bbb`](https://github.com/JoshCLWren/suplex-saga/tree/4ac81bbb650e754078143320ca28ba5d41006f6d) [CHANGES REQUESTED and parked](https://github.com/JoshCLWren/suplex-saga/issues/618#issuecomment-8202183804): hit-only strict-check passes, but attacker appears unsupported in hold, foot ~12 cm below mat and intersections up to 14 cm; not approved for visual acceptance. Preserve as rough editing checkpoint only. None promoted or merged. Freebuff latest checks report no new reproducible issue. Actual source-model/owner visual acceptance, real Ready match, Capy readiness and hosted publishing remain; no new hosted release.


All source lanes are merged at main `8526a863`, 834 hosted green; latest integration refresh changes documentation only. The remaining acceptance is concrete local work: use source-quality wrestler GLBs and real skin/gear/size contacts in both views, choose/edit and review the separate Drafts (including grounded Cross Armbar deficiencies), mark only approved existing/new moves Ready, verify the genuine file IDs/actual match dispatch and a complete real-roster phone match; verify cold previews/Capy loading, private hosted save and publishing. No separate Draft approved for production, no actual visual or hosted release claim.


## Current editor stress and ring geometry regression (#621, merged main)

[Independent Terra adversarial pass](https://github.com/JoshCLWren/suplex-saga/issues/621#issuecomment-8202402076) at `c4a2d6c7` (program main `8526a863`): 570/570 available program/move/editor blobs, 39 focused tests, actual reference Chromium at 1280×800 and 390×844. Rapid braced translation/turn arbitrary-time scrub deterministic and authored JSON unchanged; canvas select, elbow drag, other anchors and exact Undo; sticky grip follows target in both panes and double Undo; Top Rope Splash hip drag inserts exactly one key in each pane, preserves both turnbuckle foot targets and other keys, save/Undo/reload exact; separate size correction Auto/identity/roles/reload passed, zero page errors/no synthetic Ready queued. No new runtime defect. Claim #621 receipt 8202343123; [released after verification](https://github.com/JoshCLWren/suplex-saga/issues/621#issuecomment-8202587907). Actual real roster/phone acceptance still pending.

Agentastic's earlier brittle test was rejected by Sol because normal 1 cm owner pose offsets failed. Astra corrected exact `52e2711d`, [Sol independent PASS](https://github.com/JoshCLWren/suplex-saga/issues/621#issuecomment-8202424974), integrated only test blob `9db25ac5d` at `300e2b0a`: typed test-owned pose independent of shipping move data, both soles and two reachable heights, 0/+1cm offsets; independently reconstructs sole world coordinates against pad geometry, actual erroneous pad height mutation fails. Independent 8/8 nearby tests; combined 835 tests /152 files, focused test and pinned format green; merged main `b2cc86d5` with 835 hosted checks green. No production source, move data, or new release. Freebuff 16:32 report docs-only, Capy selector `39463b38` remains separate/unmerged; real roster/Ready/hosted checks unchanged.


Agentastic active #620 claim at `aef991d6`: local-history restricted/failed read reportedly blocks bundled open. Dot independently reviewing, not duplicating implementation or adopting source before approval. [Sol changes-requested](https://github.com/JoshCLWren/suplex-saga/issues/620#issuecomment-8202607748): fallback preserves newest raw revision and no deletion/CAS bypass; however, a newer draft/ready row whose read throws is silently skipped and can allow explicit save/Ready of older content without warning. All-throwing local-only history and failed listing also need explicit unavailable-versus-empty notices. Agentastic owns repair. [Freebuff 16:52](https://github.com/JoshCLWren/suplex-saga/blob/39800a6/docs/local/freebuff-1229-1652.md) independently found no deletion or new fault beyond this scope. Freebuff 16:32 notes are older; Capy #653 remains open at exact `5d30dc27`; separate selector `39463b38` unchanged/unmerged in this integration. Main `b2cc86d5` contains all previously completed source; no new source or move changes, no additional runtime work in #621. Repository still 0.111.0; real roster, owner-approved Ready and hosted private save/publish remain actual checks.


[Agentastic 16:56 visual audit](https://github.com/JoshCLWren/suplex-saga/blob/7960a74c/docs/local/agentastic-1229-1656.md) under Agentastic's #618 claim: reference rig big_boot head gap 32.1 cm, superkick chin gap 19.6 cm, stomp both chest gaps 19.4 cm/no recoil. Concrete reference content observations, not a real-roster proof or source loader defect. Production originals unchanged. Resolve claim ownership before separate draft corrections; use actual source-quality models and owner visual acceptance, do not auto-promote. All existing source lanes merged/main 835 hosted; no code or draft merge in this update.


## Stomp reference Draft completed

[Separate Stomp reference Draft](https://github.com/JoshCLWren/suplex-saga/tree/074b065c9f3ed4ea3df3e1a8457e53f307fb8031) [independent Terra safe-to-share pass](https://github.com/JoshCLWren/suplex-saga/issues/617#issuecomment-8203339344), #617 [claim released](https://github.com/JoshCLWren/suplex-saga/issues/617#issuecomment-8203343504). Exact current `b2cc86d` reference geometry: original +19.42 cm foot/chest gap at each named impact, candidate shallow −1.06 cm capsule overlap at both with separate lift and receiver fold/recoil. Original Stomp untouched; all 22 IDs/times/eases, hit-only result, rules, support foot, impact/endings unchanged. Strict checker passes. Seven existing advisory warning intervals remain (up to 8 cm own forearm/chest); proxy contact is not real model contact. Actual mesh, mixed sizes, counterbalance, additional outcomes and owner visual approval remain. No Ready/promotion/merge. Big Boot and Superkick remain reference audit priorities; no duplicate implementation. Freebuff 17:07 no new source failure, Agentastic #620 active repair remains separate. Main all completed source green (835 hosted), no code/production move changes.


## Multi-version game replay and fresh reference match (#621, merged main)

[Terra actual independent current E2E PASS](https://github.com/JoshCLWren/suplex-saga/issues/621#issuecomment-8203612642) at `2cff75cd` (program main `b2cc86d`): 92/92 strict, actual catalogue 92 Draft/0 Ready; 12 finite/nonblank/changing outcome samples; real reference 390×844 12-turn match, 1,083 finite live file-backend frames, pin victory/map, no page errors/offscreen controls. Actual multi-version game fresh boot shows newest Ready enabled, Remove restores older imported Draft hidden after reload/match, second Remove restores bundled Draft, clears storage and stays hidden after reload. No real roster/physical phone acceptance. No runtime defect found.

Agentastic exact `f216ec39` test [Sol independent PASS](https://github.com/JoshCLWren/suplex-saga/issues/621#issuecomment-8203536234) adopted only `tests/moveMenuLoading.test.ts` blob `10748b34` at `60de60f6`, three test-owned versions (bundle Draft, earlier imported Draft power 4, latest Ready power 6), real serializer/fresh MoveImports/menu and restore/final empty assertions. Complements actual browser boot/removal, does not replace it. Combined 836 tests /152 files, focused 8/8, pinned format green; test-only source merged main `7731a44f` after 836 hosted tests and full CI passed. #621 claim 8203521206 [released](https://github.com/JoshCLWren/suplex-saga/issues/621#issuecomment-8203726488); Agentastic #618 active audit separate. No production source/moves/Capy changes. Real roster, owner visual Ready and hosted private adapter/publishing remain local checks. No new hosted release.


Latest main `7731a44f` contains all completed source, integration is docs-only ahead. Agentastic #620 last published independent changes-requested remains 8202607748 (no newer receipt observed); no duplicate repair or adoption. Capy #653 live head `5d30dc27` remains open, other selector separate. Actual roster/source models, owner visual Ready polish/match and private hosted store/publishing remain local acceptance; 0.111.0 repository version, no new hosted release.


## Latest four isolated pose drafts, #617 released

[Claim released](https://github.com/JoshCLWren/suplex-saga/issues/617#issuecomment-8203971842), all four scoped lanes checkpointed separately; originals unchanged, none Ready/merged:

- [Big Boot `94532e3a`](https://github.com/JoshCLWren/suplex-saga/tree/94532e3a0a7d008b26e072c5909c714d7b7017cf), [Terra Draft-only pass](https://github.com/JoshCLWren/suplex-saga/issues/617#issuecomment-8203909622): 32.08→0.09 cm impact gap, no overlap warning intervals, support sole at mat; transient receiver foot capsule envelope −6.44 cm while corresponding measured sole +0.55 cm, actual toe/mesh grounding unverified. Natural run/recoil, size and other outcomes need polish; 17 authored timing/ease/rules preserved.
- [Superkick `34d7ad17`](https://github.com/JoshCLWren/suplex-saga/tree/34d7ad17aea1507bcbaedccdb721500782e329f3), [Sol Draft-only pass](https://github.com/JoshCLWren/suplex-saga/issues/617#issuecomment-8203912362): 19.61→−0.33 cm impact capsule gap, support near zero residual, final receiver envelope improved to −2.94 cm transient. One 2.14 cm forearm/foot overlap, baseline near locked knee ~1.8° and stiff arms remain. 20 timing/ease/rules/original unchanged; real mesh/size/outcomes pending.
- [Running Cutter `9137443d`](https://github.com/JoshCLWren/suplex-saga/tree/9137443d6d5091911fb1123a5bdcea75d30f5af9), [Astra Draft-only pass](https://github.com/JoshCLWren/suplex-saga/issues/617#issuecomment-8203914721): new separate editable first pass, original empty unchanged, two advisory overlaps (6 cm hand/upper arm and 2 cm forearm/upper arm), stiff finish and receiver pelvis/head ~28 cm above mat remain real visual polish. No head/neck warning in reference; not actual skin or Ready.
- [Boston Crab `4d2bad5c`](https://github.com/JoshCLWren/suplex-saga/tree/4d2bad5c69825f3fc6fa81c90943aeae390325a9), [Terra changes requested / parked](https://github.com/JoshCLWren/suplex-saga/issues/617#issuecomment-8203968229): rough 14-key hit-only checkpoint; 47 warning intervals, 26.56 cm transition guide miss, release thigh −12.25 cm below mat, contorted/perched hold. Not approved, no further automatic churn; preserve original and rough version for local correction.

Main `7731a44f` 836 hosted; Agentastic 17:35 test-only paired with separate Capy selector older head, no duplicate uptake; Freebuff 17:34 report predates 836 source and does not supersede it. Capy #653 exact `5d30dc27` still open, separate `39463b38`; #620 Agentastic pending Sol review follow-up. Actual source-quality roster/physical phone and owner-polished Ready/hosted acceptance remain. All preceding Draft receipts and local steps retained. No production moves or source changed in this update.


## Fresh integration check and current storage review

At `cb8507b7`, program matches main `7731a44f` (two documentation files only ahead); fresh `pnpm check` passed 836 tests /152 files, typecheck/lint/file size green. #621 [released](https://github.com/JoshCLWren/suplex-saga/issues/621#issuecomment-8204038247). No unmerged production source from completed lanes.

Agentastic #620 successor `a68dde75` [Sol changes requested](https://github.com/JoshCLWren/suplex-saga/issues/620#issuecomment-8204030246): normal bundled fallback, numbered unreadable rows, local-only diagnosis, deduplicated notice and raw CAS repaired on branch, no deletion/CAS bypass. One narrow timing issue remains: source-known unavailable history/newer unreadable row warning must appear synchronously on open, before async history refresh/re-read leaves Ready/edit available, and stay until verified newer content restores. Otherwise older content can be explicitly saved/queued before the warning is seen. Agentastic owns claim; no integration or duplicate repair, independent review source-based only. Capy separate. Separate Running Cutter/Superkick and other Draft links above are editable candidates, not actual production/visual approval; no Ready promotions. Real source-quality roster/physical phone/hosted acceptance remains.


## Storage-warning independent follow-up (#621 released)

[Freebuff 17:54 report](https://github.com/JoshCLWren/suplex-saga/tree/2c5fa940) is docs-only: no new defect in current main, corroborates the unmerged Agentastic candidate `a68dde75` loses warning after successful save/Ready. [Terra independent source changes requested](https://github.com/JoshCLWren/suplex-saga/issues/620#issuecomment-8204276360) agrees with earlier Sol initial-open timing issue and adds persistence: keep source-known unavailable row IDs in active history session, show before any await, preserve through edits/Undo/autosave/Ready/list refresh until a verified read supersedes. Existing raw CAS/history protected, no known deletion or bypass, actual candidate browser unavailable (source review only; denied staging not retried). Agentastic owns implementation, no duplicate work or integration. #621 [released](https://github.com/JoshCLWren/suplex-saga/issues/621#issuecomment-8204282974); integrated program remains the [actual reference editor stress-pass](https://github.com/JoshCLWren/suplex-saga/issues/621#issuecomment-8202402076) with 836 hosted green main `7731a44f`; no new source. Capy-selector failure/retry is separate, not adopted. Real roster/owner Ready/physical phone/hosted acceptance unchanged.


## Opt-in physically scaled reference diagnostics (#617, merged main)

Astra exact `7204327e` [independent Sol PASS](https://github.com/JoshCLWren/suplex-saga/issues/617#issuecomment-8204680475), integrated nine approved diagnostic/tool/test/docs files `030b4148`. `pnpm move:strip body_slam --scaled-reference all small huge` and `pnpm move:clips moves/body_slam.json small huge --scaled-reference` now build actual scaled stand-in skeletons at 1.55/1.80/2.15 m and select matching file overrides, not just different selectors on a medium skeleton. Default/no-scene paths unchanged; separate filenames/labels; explicit radii remain absolute, defaults scale. Reports excessive floor capsule peaks per outcome/role with bind padding/3 cm tolerance; advisory not Ready/checker gate or mesh/ring verification. Combined 841 tests /153 files, pinned formatting green; merged main `98bb79dd` after 841 hosted tests passed. Current bundled Body Slam commands actually generated three SVGs and reported 107 overlap intervals and four floor-envelope peaks on small/huge (e.g. defender upper arm 21.5 cm below mat at landing proxy). This is a diagnostic, not a claim of pose quality; original file untouched. #617 [claim released](https://github.com/JoshCLWren/suplex-saga/issues/617#issuecomment-8204925903) after merge.

Two independent Codex move reviews remain separate: [Standing Spanish Fly Draft PASS](https://github.com/JoshCLWren/suplex-saga/issues/621#issuecomment-8204564465) exact `dfb8f4aa` strict all three outcomes, selected-size checks used one medium rig, held/sole proof reference only, actual mixed height/mesh and upper-arm floor excursion need polish, no independent painted render inspection. [Standing Shooting Star Press CHANGES REQUESTED](https://github.com/JoshCLWren/suplex-saga/issues/621#issuecomment-8204573116) exact `ab67e01f`: medium hit convincing (painted 3D stand-ins, not private roster), miss arm floor up to 32 cm small/huge, blocked thigh up to 20 cm huge/small; mixed size hit/block contact gaps/overlap remain. Preserve owner's received hit; fix other outcomes/mixed fit with move-local data after claim check. No Codex branch, production move, assets, Capy, Ready or hosted release changes in integration.


## Unbundled move removal regression (#621, pending main)

Agentastic exact `1128cb2f` [Sol independent PASS](https://github.com/JoshCLWren/suplex-saga/issues/618#issuecomment-8204930583) adopted only approved `tests/moveMenuLoading.test.ts` blob `e7b590c7` at `43218849`, not the historical report. Unique strictly valid Ready ID absent from bundle; real serializer/read storage, fresh MoveImports replay, exact match menu assertion, then Remove must remove catalogue/menu and persist empty history (no bundled restoration). This is a model-free test that manually mirrors boot loop; complements earlier [actual editor-created new move workflow](https://github.com/JoshCLWren/suplex-saga/issues/622#issuecomment-8200560583) and [actual fresh-boot multi-version browser](https://github.com/JoshCLWren/suplex-saga/issues/621#issuecomment-8203612642), not literal current production DOM test. Combined 842 tests /153 files, focused 9/9, pinned formatting green. #621 claim 8204928489 pending source merge. Real new owner-approved move, physical roster/phone and hosted private save/publish still local acceptance. Agentastic #620 storage and Capy separate; prior Codex draft reviews and limitations unchanged. No production source/moves/assets changed.

## Model height continuity checkpoint — review pending

Actual source model geometry was already physically scaled; arbitrary player/rival template height multipliers caused model sizes to swap on casting or change when the native pair appeared. The correction shares one ring reference metre across both support sprites, native pair and Darius, preserves actual model dimensions and stage composition, and passes both casting directions at 390×844 (four normal Quick Jab routes, no errors). See [exact source and actual screenshot measurements](docs/evidence/model-height-continuity-617/README.md). Existing fictional template stats and larger genuine models are unchanged. Full 1,048 tests/build passed; independent review and combined natural phone release run pending.


### Curated source-quality roster integration (#605)

Current main `f05cffc6` already incorporates the independently reviewed height/perch/reflow and owner-approved Running Lariat work in #790. The completed curated roster checkpoint #789 is additive only: seven exact full-quality GLBs and actual shared-neutral support caches (Donato Trevino, Darnell Broadus, Gareth Pembridge, Somsak Phumiphat, Kerem Ozturk, Preecha Rattanakul, Haoran Deng); two new verified bookable fighters, Donato and Darnell, and five candidates awaiting their own cold match checks. No new starter selections and no changed existing identities or stats; old careers append the same new rivals without resetting progress. Niran Chaisiri remains deferred due to transport size, not visual suitability; no model or runtime split shipped. Evidence from #789 is preserved exactly at [source roster evidence](docs/evidence/source-roster-605/README.md), including full phone throttle Donato and one Darnell exchange. Existing source-quality models unchanged. Integration branch only; no merge or deployment here.


### Actual ring rope-placement correction (#596) — independent review pending

Owner reported legs cross the ropes in throws. Actual controlled phone comparison reproduced Snap Suplex, Lariat and Body Slam side-rope envelope excursions of 29.85–63.62px; with native full-outcome actual selected-model envelope staging, all eight tested throws/roles reached 0px, preserving shared athlete metre and owner-approved art. 57 ordinary outcomes × four actual casts (including packed Brokk) fit at both edges and directions; visible pre-approach and nearest legal depth, no per-frame world shift. Rare impossible room returns ordinary player to same menu without paying price or applying damage; opponent rests visibly. See [actual receipts and limitations](docs/evidence/native-ring-fit-596/README.md). Current main 8cab8073 already carries reviewed roster/Dropkick/Spear release; no moves, art or roster changes here. Full 1,079 tests/194 suites locally green. Exact source 4cc0631c completed ordinary 390×844 eight-turn game, natural counted pin victory and gym return 1W/0L; both new moves naturally landed, 304 actual native frames with zero projected side-rope excursions, no errors or shared-scale discrepancy. Separate impossible-width fixture through actual legal player menu retained identical turn, offensive count, stamina/momentum/HP and all nine actions. Independent review and hosted checks required before merge. The ring itself remains rectangular and should separately be given realistic square proportions and more generous space.


### First gym source-quality roster: five further bookable fighters (December 31)
- #798 changes only five existing model role flags and the first-gym test. Gareth Pembridge, Somsak Phumiphat, Kerem Ozturk, Preecha Rattanakul and Haoran Deng all passed ordinary 390×844 cold 1MiB/s readiness, actual legal attacks and menu return. Two selectable starters and eight additional bookable wrestlers yield nine opponents per starter, with old four-row careers preserved. No new assets or changes to Ready moves.
- Complete actual Kojiro/Haoran 16-turn natural pin defeat, 937 sampled native frames, zero rope excursion / scale mismatch / page or HTTP errors, correct gym 0W/1L record. Same-session rematch 8.131s and zero new GLB requests. Cold booking-to-menu 32.392–38.337s; visible gate. No physical-phone or Vercel claim. [Evidence and exact source/checks](docs/evidence/roster-ready-605/README.md).
- Existing Esteban remains deferred pending practical cold-load evidence; Niran original source retained locally, transport-size blocker unresolved. No quality downgrade or change to starter options. Native Sol author, independent review and hosted checks required.


### Combined source-quality roster and three approved moves (December 31)
- Owner approved Powerbomb, Frog Splash and Elbow Drop. Revised exact Draft source is unchanged except status Ready; all three strict checks PASS. Sleeper and Ankle Lock remain Draft. Source scope includes previously verified five bookable fighters and four docs-only move-authoring-loop paths; no additional renderer or mechanics edits.
- Actual 390×844 Kojiro/Tane full ordinary match: 11 turns, natural pin defeat, gym 0W/1L $82, 452 native frames. Powerbomb block and Frog Splash miss naturally played. Separate seven-turn legal controlled-randomness path landed Elbow Drop 24 damage, Powerbomb 29, Frog Splash 30 after ordinary climb; 297 native frames, action/menu return. Both sessions zero HTTP/JS errors, ordinary rope-envelope outside 0px and shared scale mismatch 1.42e-14. [Receipts and method](docs/evidence/approved-three-roster-1231/README.md). No physical handset claim. Combined review/CI and production verification pending. #785 reversal remains separate.

### Shared support pose configuration and legal reversal (December 31)
- Combined independently reviewed sources #785, #802, #808, #810, #812, #813. Neutral standing/idle/exhausted and breath data are now one strict JSON asset, with unchanged poser and actual numerical results. Actual rendered SIT support cells restored in all eleven curated caches; no GLB or other cache cell changes. Actual-model move strip works with the shared loader, and authorized authors/reviewers can work independently without Dot being a bottleneck.
- Actual controlled phone Reverse It: visible registered SIT/HURT then STAND/FACE_DOWN, free counter exactly 24 damage and 24 stamina, normal hold/Let Go/menu, no duplicate offensive count. Separate ordinary 10-turn 390×844 match ended natural Boston Crab defeat and correct 0W/1L gym return; 424 native frames, no errors, scale mismatch ≤1.42e-14 and zero projected side-rope excursions. [Receipts and limitations](docs/evidence/support-config-1231/README.md).
- Generated main deployment alias retention fix included exactly as reviewed; no live retention/deployment mutation in this branch. No new moves, geometry, roster or source GLBs. Arena data extraction remains separate.

### Non-fighter role catalogue (#608)
- The first gym remains the real lobby and singles-bout slice, with Darius Mistry its active official; manager hiring, trainers, police, fans and shops are not currently reachable. `npcs/roles.json` is the schema-checked canonical role assignment. Existing Darius model and gesture atlas, texture identity and calibration are exact; renderer and generator consume the same assignment. No new GLBs or cache/visual changes.
- Five existing owner-approved candidate identities are reserved for manager, police/security, grocery and coach/trainer roles, with no runtime fetch or activation. Current fighter lists and pack order unchanged. Actual booking guard rejects those NPC IDs even in a corrupted fighter slot. [Role data guide](docs/npc-roles.md). Local type/lint/size/build and 1,116 tests green; independent review and CI required. Dormant NPC gameplay and civilian immunity remain separately tracked.

### Approved Sleeper Hold (#458)
- Josh accepted the revised no-tap Sleeper Draft (#796). Source is transferred exactly except its status becomes Ready; original reference, both casts and continuous hold-loop evidence preserved. No new animation authoring or rules change.
- Actual 390×844 legal hold proof: four ordinary attacks earn Tane 74/166 HP and sufficient player momentum/stamina; controlled legal rear stance only, actual match menu. Native hit 26 HP, actual Wrench 19 HP once and 1780→1200→1780 loop, unchanged offensive count, ordinary Let Go tail and subsequent legal menu. 312 native frames, 74 Sleeper, zero projected rope excursions/JS/HTTP errors, shared scale discrepancy ≤1.42e−14. [Proof and limitations](docs/evidence/sleeper-ready-458/README.md). No natural rear acquisition or new whole match claim.

### Current gym arena parity and safe hold-switch integration
- The existing gym geometry, projected coordinates, camera/framing and authored guides now come from one checked arena JSON asset; exact geometry/material/light/texture fingerprint preserved, no art change. The proposed square ring is NOT included and requires separate visual approval.
- Includes the independently reviewed role data and approved Sleeper Ready, plus hold switching guard: down-only held releases cannot jump into rear-standing Sleeper, direct invalid switch cannot pay the fee or start a new move. Actual final combined legal Camel→Boston switch, invalid Sleeper refusal, then Let Go and normal menu passed. Natural complete ordinary 10-turn 390×844 match on pre-guard parity/NPC/Sleeper overlay ended pin loss and correct gym return; no switch occurred there. 407 natural / 106 final fixture native frames, zero rope excursions and page/HTTP errors. [Receipts](docs/evidence/arena-npc-sleeper-1231/README.md). Full final 1,124 tests / 201 suites locally green. No new authored motions, source models or role features. Independent review and hosted CI required.

### Production JavaScript bandwidth (#688)
- Production bundle only: esbuild syntax/whitespace minification, no identifier mangling; readable dev with inline maps unchanged. Actual build raw 13.61→6.20MB, gzip 1.139→0.900MB, default Brotli 0.736→0.664MB. No model/texture/game/editor changes, no new animation quality claim. Cold actual 390×844 source-quality Kojiro/Tane/Darius sessions at 120ms/1MB/s title 3.720→3.329s and first menu 29.617→29.421s; 20.45MB GLBs still dominate booking. Candidate six legal Body Slam actions, natural pin loss and gym 0W/1L/$82, zero HTTP/JS errors. [Exact receipts and reproducible local checks](docs/evidence/production-minify-688/README.md). Four focused startup/CLI tests and dev smoke passed, independent review and hosted full CI required.
- The first hosted minified check exposed a test-only literal whitespace hook break, not an ordinary runtime failure; all 21 existing diagnostic consumers now use a test-only exact-one whitespace-tolerant hook with unchanged bindings/behavior, no production debug surface. Seven focused tests plus actual minified/readable hook syntax compile pass; hosted career rerun required.

### Reachable first-gym injury recovery (#822)
- The playable gym now exposes the existing Physio Kit only when the captain has a saved injury: use an existing kit, or buy one for the existing $55 and then use it. Healthy UI and all booking/rival/economy rules unchanged. Existing healing/inventory/save methods still own the behavior.
- Actual 390×844 source-quality game fixture records a genuine persisted injury state through existing injury API, reloads/continues, uses the starting kit, reloads to verify cure, buys and uses a replacement, correctly disables unaffordable $54 purchase, then enters the regular injured Tane 3D match menu with legal actions. Zero JS/HTTP errors; no physical phone or organically incurred injury claim. [Evidence](docs/evidence/gym-treatment-822/README.md). Independent review and hosted CI required.

### Combined production bandwidth and reachable injury recovery
- Exact independently reviewed #823 successor and #824 source/evidence transferred; only Handoff additive. Shared test-only career hook repairs minification's whitespace-anchor CI failure across all former consumers, no production debug exposure. Full repaired career completed and rendered genuine imported Ready fixture; final 1,131 tests / 203 suites, type/lint/size/production build passed locally.
- Actual uninstrumented exact combined 390×844 ordinary three-action Body Slam/Body Slam/Pin match ended Kojiro natural pin win, $120 +80 XP, LV2 and gym return; zero JS/HTTP failures. [Combined proof](docs/evidence/gym-bandwidth-treatment-1231/README.md). No new animation, arena, roster or other gameplay changes, no deployment by author.

### One conditioning drill between completed gym matches (#825)
- Owner chose one drill between matches. Existing +6 max STA, +10 max HP and $16 conditioning result/goal/save behavior reused exactly in first-gym lobby, with optional persisted last-used completed player match count. Available once on new/older save and once per actual settled bout, no accumulated drills or duplicate/reload/rest/booking rewards; existing non-gym training remains unchanged.
- Actual 390×844 real career $110/148HP/91STA → $126/158/97 after first drill, disabled persisted across real Continue; ordinary 10-turn natural loss to Tane ($94), return re-enables one drill, actual second $110/168/103 marker1 disabled, zero HTTP/JS faults. Full 1,137 tests / 204 suites, type/lint/size/build green. [Evidence](docs/evidence/gym-drills-825/README.md). Independent review and hosted CI required.

### Sanctioned gym bouts settle normally (#828)
- First-gym ordinary singles bookings use a reused `roving_` ID; their old incidental-fight Run away action returned without result/stakes. Gym now excludes that action with a shared rule/authoritative direct guard, normal stale-menu revalidation; genuine legacy non-gym roving/street exits and technical loading-error return unchanged. No new forfeit policy.
- Deterministic actual constructed old booking/menu/action showed immediate return while $110 and 0W/0L unchanged. Actual after 390×844 ordinary nine-action match had no flee in any paged menu, natural Tane pin loss $28 and gym return $82/0W1L, zero JS/HTTP errors. Full 1,134 tests / 204 suites, type/lint/size/build green. [Evidence](docs/evidence/gym-sanctioned-828/README.md). Independent review and hosted CI required.

### First-gym drills and sanctioned settlement combined
- Exact reviewed #827/#829 union, only additive Handoff and aggregate proof. Full 1,140 tests / 205 suites, type/lint/size/build passed. Actual uninstrumented 390×844 ordinary drill $110→$126 disabled, booked Tane with no flee in any paged menu, two legal Body Slams and pin produced natural win $120/+80XP, level2/1W0L/$246 gym return enables one next drill. Zero JS/HTTP errors. [Combined proof](docs/evidence/gym-drills-sanctioned-1231/README.md). Original persisted reload/next reward and non-gym escape tests preserved. Independent review and hosted CI required.

### Equal bruised-ribs taunt legality (#832)
- The injury already explicitly prohibits player taunts. An ordinary rival could nevertheless exploit its opportunistic low-momentum branch after the opponent turned away, granting +25 momentum and a damage buff. Both menu and AI now use the same existing injury eligibility rule, and direct execution refuses invalid taunts before mutation; the injured AI continues into existing legal move/rest selection. Other injuries and normal taunt behavior preserved.
- Deterministic actual first-gym booking, real injury roll and ordinary AI path reproduced the old buff and now choose a legal Ready alternative. Six focused regressions pass; complete local type/lint/size/test (1,146 tests / 206 suites) and production build pass. Source/behavior fixture only, not a new browser injury replay or physical-phone proof; independently reviewed aggregate whole-match proof required before release.
### Earlier selected gym pair loading (#688)
- Valid booked one-v-one pair starts its two exact existing `loadMen` promises during arena preload; normal modelSheet readiness/retry remains authoritative, no unchosen model requests, no source asset changes or speculative lobby/title prefetch. Clerk/food only load in supermarket brawl; Reaper retained. Current Vercel actual GLB is Brotli-encoded and browser immutable cache already configured, no new compression artifacts.
- Actual before/after 390×844 cold 120ms/1MB/s, same byte-exact lossless compressed source GLBs: pair request starts 1.654/1.664s → .068/.331s after booking, booking to first legal menu 17.861→16.852s (one sample), 307,940B net transfer and two requests saved. Candidate five genuine ordinary Body Slams, natural $28 pin loss, gym return 0W/1L/$82; zero JS/HTTP errors in both. No new visual approval claim. [Receipts and reproduction](docs/evidence/booked-gym-preload-688/README.md). 30 distinct focused tests + type/lint/format/size/build passed, hosted full CI and independent review required.
### Bounded first-gym model resource lifetime (#688)
- Real same-page four-cast controlled source-quality fixture measured prior successful parsed roots/geometries/textures/sheets 2→4 / 2→4 / 6→12 / 2→4 after actual clone disposal/Phaser scene shutdown (GPU-process PSS 458→794 MiB on software renderer). Next valid gym booking now retains selected pair only; previous inactive gym roots retire after last pair/sheet lease, deduplicating shared geometry/material/texture/ImageBitmap disposal, and inactive Phaser gym sheets retire with stale publication canceled. Editor/non-gym paths and original model quality unchanged. Candidate counts stay 2/2/6/2 through every cast, GPU PSS 448–458 MiB and JS backing ~62 MiB; renderer PSS still rises more slowly. Older evicted opponents may transfer again; no duplicate raw cache.
- Current overlay actual 390×844 normal two Body Slams/Pin win, level2 $246 gym return at 34.905s; same Tane warm rematch menu .845s, next legal Body Slam and normal response returned menu, only two selected GLB requests across both bouts/actions and zero JS/HTTP errors. Full 1,153/208 tests; source-only/controlled/ordinary proof distinguished. [Evidence](docs/evidence/gym-model-lifetime-688/README.md). Independent review and hosted CI before release.

### Bounded gym loading and injury parity combined
- Exact independently reviewed #830/#834 stack and #833 union (32 original non-Handoff paths) transferred; three deliberate successor blobs and additive Handoff/aggregate proof only. 1,159 tests / 209 suites, type/lint/size/build passed locally.
- Actual ordinary 390×844 complete six-action Tane match: initial drill $110→$126, legal attacks/no free flee, natural pin defeat $32, gym $94/0W1L with next drill enabled. Same-pair warm rematch menu .853s and one legal native exchange returned to normal menu, only two selected source GLB requests throughout, zero JS/HTTP failures. [Combined evidence](docs/evidence/gym-loading-rib-parity-1231/README.md). Bruised-ribs AI parity verified by actual deterministic source fixture, not claimed organically replicated during this match. No asset or move edits; independent assembly review and hosted CI required.

### Reachable first-gym career goals (#835)
- The lobby now displays one existing attainable active goal and automatic reward: Clean Victory Streak (one clean win) or Iron Discipline (two Ring Drills across completed matches), +15% future match salary or +3 strike/+3 grapple and original Face values. No inaccessible city/heel/stable-size offer, no reroll farming. Legacy non-gym dual choice unchanged. Old usable partial goals preserve ID/progress/reward, unreachable choices safely normalized without losing paid rewards, completed reload cannot repay; existing single drill marker remains authoritative and hidden legacy stations cannot bypass it.
- Actual ordinary 390×844 real Kojiro/Tane career first drill $110→126, Iron 1/2, genuine Continue unchanged; nine legal turns natural pin WIN and gym $246 1W/0L; permitted second drill $262, goal complete1, salary100→115%, Face6→18, next Clean Victory 0/1 offered. Reload exact completion/reward/disabled marker; no JS/HTTP errors. Clean-win salary/stat/old-save/interruption proofs separately source fixtures, not claimed browser completion. Full 1,168/210 and type/lint/format/size/build green. [Evidence](docs/evidence/gym-career-goals-835/README.md). Independent review/hosted CI before release.

### Visible first-gym singles standings (#840)
- Compact collapsed native disclosure shows the current player's real rank/points; expanded table derives actual singles record and existing points from legacy rankings, filtered to genuinely bookable gym source models (deferred candidate/NPC excluded, recovering active fighter still ranked), recalculates honest tied places. Existing stored data, ranking/booking/payout/title rules unchanged.
- Actual 390×844 first gym ten fighters all tied #1/950pts 0–0; five legal attacks natural Tane pin loss $32/gym $94, reopened table Tane #1/995/1–0, eight tied #2/950, Kojiro #10/905/0–1. Collapsed default, actual before/after disclosure added no requests. Separate genuine fresh Continue reload exact initial table; settled old-save restore source proof. Zero JS/HTTP failures, only two selected GLBs. Full 1,173 tests /211 suites and type/lint/size/build/format passed locally. [Evidence](docs/evidence/gym-standings-840/README.md). Independent review and hosted CI required.
### Accurate first-gym result popularity guidance (#838)
- The first-gym victory modal previously promised title shots from popularity even though the gym explicitly cannot book popularity shots or access legacy title screens; actual earlier phone screenshot and deterministic real settlement above threshold confirm. Gym-only result guidance now says popularity is tracked in the gym. Existing rating explanation, gained popularity, rank changes, score and non-gym title-shot eligibility/unlock receipt unchanged.
- Two focused actual-settlement/rendered-result regressions pass (old gym assertion reproduced failure, legacy high-popularity title unlock still shown). Complete local type/lint/size/test 1,161 tests /210 suites and production build pass. This is source-only copy correction; no new championship, venue, browser proof or gameplay rules. Independent review and hosted CI required.

### Gym standings and accurate first-gym result copy combined
- Exact independently reviewed #839 and #842 source/evidence union, 1,175 tests /212 suites and type/lint/size/build green. Actual 390×844 ordinary match: all ten initially tied #1/950; six legal Body Slams and two pins, natural Tane pin loss $32, gym $94/0W1L, Kojiro #10/905, Tane #1/995, eight tied #2/950. Genuine settled reload/Continue preserves exact rows and collapsed default; reopening adds no extra requests, only two chosen source GLBs, no JS/HTTP failures. Win-only popularity message separately tested by actual source settlement (browser match ended in loss). No new championship or ranking mechanics. [Combined proof](docs/evidence/gym-standings-copy-1231/README.md); independent assembly and hosted CI still required.

### Physical first-gym proportions and vertical framing proposal (#596)
- Real desktop screenshot found ring/actor metre mismatch and far official lacking perspective attenuation. Existing physical ring footprint and material/source model quality unchanged; top/middle/lower ropes 1.2/.75/.4m, posts1.4m and pad1.3m align authored reference. One constant physical actor metre at neutral ring plane for both support/native/held; official uses his own actual floor projection (including walking tween). Phone approved actor size held within ~1px; desktop larger via physical projection, not wrestler-size overrides.
- Genuine 1920x1080 Body Slam clip1350ms showed visible alpha under health HUD (top5.47 vs80). Added whole-stage vertical fit derived from already sampled real-body envelope. Actual Tane/Gareth controlled land Body Slam/Snap/German minimum top clearances72/75/148px at 1920x1080/844x390/1920x1080 respectively; no actor metre changes, zero errors. Both actual legal corner miss paths and planted held-perch verified. Earlier 390x844 normal 9-action match ended pin defeat with 496 native and hold frames at constant metre, returned gym, no JS/HTTP failures. See [evidence](docs/evidence/physical-gym-composition-596/README.md); Final ordinary runtime phone match/count completed nine legal actions, natural pin defeat/return, 403 native and 326 official samples, all three actual hand-up/slap pairs and visible ONE! screenshot, zero rope outside/errors, 1.42e-14 scale residual. Exact lobby-only stylesheet smoke and actual three-view geometry parity after mechanical size-guard extraction completed. Full local 1172/210/type/lint/format/size/build; independent review completed at original ring head and Josh explicitly approved shipping the corrected ring. Current-main exact union verification before coordinated release; not yet shipped by this author.
- Josh selected Ship corrected ring; exact reviewed ring incorporated on current standings/copy main91bd, only additive Handoff overlap and all 48 non-Handoff entries exact. Final integrated normal 390×844 ordinary eight-action match natural Tane pin defeat and $82 gym 0W1L, 447 native frames, 336 actual official samples with three visible count pairs/ONE! and depth-calibration residual 1.42e-14, zero rope outside/JS/HTTP errors. Two selected model requests; standings initial tie, postsettlement Tane#1 995/Kojiro#10 905 and genuine Continue same exact rows/collapsed. Full current 1179/212 and type/lint/size/format/build green. Evidence/author review in linked README, final exact independent review/hosted CI before coordinated release.

### Temporary game audio suspension (#846)
- Owner requested sounds temporarily off. One switch `GAME_AUDIO_ENABLED=false` in `src/systems/audioPolicy.ts` prevents both central web-kit audio engine construction and Phaser sound manager; no audio load/play/gesture unlock or saved audio preference rewrite. Existing speaker HUD shows truthful disabled muted state. All original sound assets/cues/volumes/storage retained; restore flag true to re-enable original behavior/preferences. Already-open old game tabs need refresh after release.
- Actual minified 390×844 ordinary title/gym/bell/11-action match natural pin defeat → $94 gym and genuine settled Continue: 17 samples zero audio context/resume/buffer/oscillator/media play, zero audio downloads, prior explicitly unmuted saved preference false preserved, only two selected GLBs, zero JS/HTTP errors. Full local 1182/213/type/lint/format/size/build green. [Evidence](docs/evidence/temporary-audio-off-846/README.md). Await independent review and hosted CI.

### Approved Gorilla Press Slam and Heavy Forearm release
- Josh selected both Codex drafts (#811 exact80d037d, #847 exact73b1708), independently Sol draft-approved with original historical visual proof retained. Only exact files anvil_press_slam/heavy_forearm status draft→ready, no pose/rule/outcome/size/asset changes. 95 total, 26→28 Ready and 69→67 Draft. Strict all95 moves, full1182/213/type/lint/size/build locally.
- Actual legal current 390×844: three standing Heavy Forearms earn Gorilla Press (opponent95/166 HP, player37 momentum/84STA). Gorilla paid28STA/25momentum, actual 29 damage and down/stunned, correct ordinary menu, later below-momentum lock; Heavy first actual24 damage. Four legal target clicks use one-shot low outcome RNG then immediately restore normal seeded RNG; no stance/health/cost/damage injection. Normal subsequent play natural pin WIN after eight actions, LV2/gym$230/1W0L, exact genuine Continue standings. 339 native frames, zero rope outside/errors/audio fetch; exact game native impact/press/finish and actual ring screenshots. Actual current hosted-style editor renders both real models in two views and exports Ready with all results exact. [Evidence](docs/evidence/approved-press-forearm-release-1231/README.md). Await independent review and hosted CI.

### Approved Fisherman Buster release (#435)
- Josh approved Muse #852 exact bdcec64e, Sol Draft PASS8267549773. Only exact fisherman_buster status Draft→Ready, 11 original evidence artifacts byte-identical; 95 total 29 Ready/66 Draft. Strict all95, local1182/213/type/lint/size/build pass; hosted format/check pending. No other move/pose/rules/art changes.
- Actual legal 390×844 Kojiro/Tane: two Heavy Forearms earn genuine Fisherman eligibility at opponent119/166HP, player28momentum/86STA. Three legal clicks use one-shot low outcome RNG then restore original seeded RNG. Fisherman pays24STA/15momentum, 27 actual damage, native vertical1240/impact2020/finish2860, normal menu. Natural seven-action pin defeat, gym$82/0W1L, genuine Continue standings persisted; 415 native samples, zero side-rope outside/errors/audio requests, two selected GLBs. Actual hosted-style editor same file Ready export and all 14/6/6 key outcomes exact. [Evidence](docs/evidence/approved-fisherman-buster-release-1231/README.md). Independent final review/hosted CI still required.

## Move-tree foundation — reviewed integration candidate (December 31)

Base: deployed Fisherman Buster release, 9e25455b. All 95 ordinary move-file blobs
match that exact main, including 29 Ready and 66 Draft. The catalogue extracts and
round-trips all 36 complete files; no promotion, source model changes or animation
rewrite. Runtime still reads the existing explicit format. Authoring tooling is
optional. Source/library definitions can be inherited and deterministically
compiled; exact movement and per-wrestler reuse are distinguished from merely
semantic similarity. Independent actor channels are explicit author-time tracks,
not an extra runtime engine.

Independent source review provenance (exact SHA and comment receipt):

- Compiler #862 8f065506, Sol → Astra, 6579607559.
- Movement catalogue #860 dd99779a, Astra → Sol, 8267813927.
- Actor reuse #865 94016f28, Astra → Sol, 8267849258.
- Optional wrist #861 ccffd252, Astra → Sol, 8267837123; assembly clarifies one-sided quaternion blending and regenerates authoring schemas.
- Physical checks #864 dadf1768, Terra → Astra, 6579626058; sampled actual-mesh diagnostics, no continuous collision certification or global Ready gate.
- Editor #863 26f2556c, Sol → Astra, 8267918219; structural inspector, detached local Draft; atomic compare-and-create preserves another tab's saved move.
- Game-neutral tools #870 edf32309, independently Astra reviewed 8267897940; generic reference/timeline algorithms isolated under `tools/choreography`.
- Independent tracks #872 3e86bd28, independently Sol reviewed 8267946206.

The editor's tree/library source is not rewritten by flat pose edits. The
[source-preserving edit-back plan](docs/evidence/move-tree-editor-857/README.md)
requires a compiler source trace and explicit shared-vs-per-use scope. The physical
and transition tools expose evidence and unsatisfied constraints; they are not
automatic visual approval. See [move-tree guide](docs/move-tree.md),
[physical checks](docs/move-physical-check.md) and [tracks](docs/choreography-tracks.md).
Independent final assembly review and hosted checks precede any release.

- Transition planner #878 183f0b8, Astra → Sol, 8268042388; one assembly-only
  test fixture uses the actual wrist shape `{ flexion: 12, deviation: 0 }`,
  retaining deliberate rejection of unsupported articulation changes.

Actual 390×844 real Kojiro/Tane/Darius primary game match: earned legal
Fisherman Buster, natural 14-action pin victory, +$120 and 80 XP, LV2, exact
settled standings Continue reload. 514 native samples, common scale residual
1.42e-14, actual referee count. Zero page errors, failed HTTP, or audio requests;
two real source GLBs. Editor on combined source: 390×844 tree+library validation,
actual two-tab ID collision preserved, touch drag, Undo, local save and genuine
reload exact. Proof at [foundation integration](docs/evidence/choreography-integration/README.md).

### Source-preserving tree editor (#882)

The tree inspector now has an opt-in source panel for facing/pitch/roll and
hip-coordinate fields. Default is a single occurrence; shared embedded edits
preview affected outcome/key consumers, external libraries stay read-only.
Reset uses exact prior source receipts. Local source revision history is
separate from flat editor history and uses atomic compare-and-append. Tree and
library export are separate from a detached ordinary game draft export.
Source slider editing is not automatic canvas/prop/timeline source edit-back;
physical fit is still unchecked. See [source guide](docs/choreography-source-edit.md).

Actual 390×844 inherited pitch touch slider, exact unaffected branches, reset,
saved source reopen, stale-tab protection, unsaved discard guard and separate
exports verified. [Proof](docs/evidence/tree-source-editor-882/README.md).

### Third choreography tooling batch (assembly off f139f87a)

- Generic non-wrestling fixture #886 32eef53e: Astra → Sol (8268258556).
- Offline BVH physical diagnostics #887 fa695d35: Terra → Astra (8268292577).
  Pinned dev-only dependency; sampled crossings/distance are still not continuous
  collision certification. No new engine or production dependency.
- Source-preserving editor #889 38756225: Sol → Astra (6579805799), including
  delayed-upload/reopen/edit race, stale-tab and discard protection.

Combined acceptance: 1,304/1,304 tests (229 files), TypeScript, Oxlint,
file-size and build checks passed. All 95 game move JSON blobs match the
deployed baseline, 29 Ready / 66 Draft. Game bundle is byte-identical to the
previous verified main build (SHA256 c2b004ed7002e4279ae25a5ccbbe722146b3b8dbee4355a019b8b3933230bd67),
so the prior complete legal phone match remains exact runtime evidence, not a
new gameplay/visual approval. The combined 390×844 real-model editor run
verified actual inherited-field touch edit, independent outcomes, source undo,
genuine reload, stale-tab rejection, library preservation and separate exports
with zero page/HTTP failures. [Evidence](docs/evidence/choreography-editor-validation/README.md).

### Fourth choreography integration: portable boundary, independent head timing and dry-run correction
- Exact reviewed #893 00d57c3c, #894 4ae44306, #892 corrected a947b3b on current main71db. 36/37 component paths byte-identical; sole package additive scripts preserve exact third BVH dev dependency/lock. All 95 authored move files exact, 29 Ready/66 Draft; opt-in head track schema and authored result metadata, legacy editor/transition/reuse guards refuse unsupported partial operations instead of silently discarding channels. New public portable boundary and correction tools remain author-only; actual Camel scratch correction still has measured physical failure, no automatic adoption.
- One narrow integration test adjustment permits exact existing pure correctionProposal→contactSolver cross-directory edge with explicit non-core negatives and dependency-free numerical modules; independent review required. Initial one stale guard failure fixed; full1316/233 passed, strict95, types including isolated public core/lint/size/build, generated tree/library and Move snapshot exact.
- Actual minified390×844 ordinary Kojiro/Tane five legal Body Slams, natural pin defeat, gym$94/0W1L, drill reset, genuine settled Continue standings exact; two chosen GLBs, no JS/HTTP/legacy room/doll/audio requests or playback. Optional in-memory Draft head track on both actual casting skeletons measured 17.5° at115ms, unchanged pelvis/seek deterministic. Actual hosted-style390 editor legacy Camel source export exact, valid independently tracked scratch source inspected/exported exact, incompatible detached draft explicitly refused and original Body Slam unchanged. [Proof](docs/evidence/choreography-fourth-integration/README.md). No deployed/merged by this author; exact aggregate independent review+hosted CI required.

## Choreography preflight (advisory)

`pnpm move:preflight` (docs/move-physical-check.md). No shipped move is free of failures (receipt in docs/evidence/choreography-preflight/). Not a gate; nothing in `moves/` or runtime changed. Open: whether the common reversed-elbow hinge readings are authoring or reading faults.
Resting support (back/head/hip/heel/knee) extends the ground checker; a floating downed wrestler fails (`docs/move-physical-check.md`). `pnpm preflight:full` is the slow diagnostic; `pnpm test` runs keyframe cases only.

## Collision gate (Jan 1, Claude Sonnet 5.5; needs a non-Sonnet reviewer)

`pnpm move:gate` blocks new or changed `moves/*.json` on mesh penetration by body region (frame, actor, region, depth), floor, ending, contact, reach and support failures, and on unknown required evidence (penetration and floor everywhere, support at held poses and resting endpoints). Existing moves are not judged; no tolerance loosened. The rejected Camel Clutch (#1055) blocks in both castings; `preflight_control_resting` passes. Step added to `docs/agents/move-authoring-loop.md`: no GIF to Josh without a passing gate JSON on the PR. Details: `docs/move-physical-check.md#collision-gate`. Stacked on #1058 (resting support). The earlier guard control (`preflight_control_spinebuster`) is clean for the older checks but its scoop impact penetrates: the test now says so. Open: reversed-elbow hinge findings on 40+ moves; the gate is a local author check, not a CI job.

