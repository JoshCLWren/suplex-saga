# Handoff

December 26, 2026, evening Central. Claude Code has the project; the owner ended the session after a long play
session and will start a fresh one for the next round. `AGENTS.md` has the commands, layout and rules.

## Start here: next round

The owner's own words on where the game stands: "the game is fun just randomly doing GTA-like stuff but there's no
rails". Two things matter most, in this order:

1. **#226, the player's man is out-damaged.** In 5 of 6 logged matches rivals hit harder (5 vs 18.5 per hit against
   Steel Crew). Not the type chart: `rivalEdge` adds damage and health, and `hitDamage` caps a rival's type bonus
   but not the player's type penalty. Write a test that equal fresh men trade roughly equal damage, then tune.
   #219 (first bookings against a hard counter) and #229 (resting never worth a turn) are the same balance pass.
2. **#223, a story led by the manager.** Nothing starts until you pick a manager; his storyline sets the goals. It
   has four open questions for the owner. **Ask them first** (AskUserQuestion, multiple choice) before building.

After those, in rough order: fighting on the floor (#216, then #217 chair and bell with a DQ if the ref sees, #218
table), throw-outs that go over the top rope (#213), superplex landing spot (#214), bank teller, loan shark and queue
(#220), hospital (#222, open questions), tap a thing on screen to use it (#225), dives and apron moves (#224). Art
orders waiting: supermarket clerk with mop and bucket (#221), grim reaper for Supernatural men (#227), lead pipe
grip (#215).

Never played through yet: tag matches, the jail and guard desk, training, slipping on a phone.

**How the play session worked (do it again).** `node tools/playtest/session.mjs <log>` serves the game on port
8000, rebuilds on every page load, and writes everything that happens to the log (screens, money, each turn's health
and stamina, menus, choices, commentary, errors). The owner plays and reports; Claude reads the log, fixes between
matches, and tells the owner to reload. Stop the server when done. The owner's screenshots land in `~/Pictures`.

## 0.71.0: from the owner's play session (December 26)

The owner played a new game on `tools/playtest/session.mjs` while Claude read the log. Fixed in 0.71.0:
- Standing men stand still and shift now and then; tired and hurt men breathe harder and more often.
- A broken hold no longer leaves the escapee stuck in the hold's pose (camel clutch arch).
- A man taps out while still caught in the hold; the hold lets go after.
- A man who gives up says so in a balloon. The player's own man never quits on his own (Run away is his choice).
- No crowd bar in brawls. Floor props start against the wall (one stood on a trash can).
- Supermarket brawls: food only (chair, plank and lid gone); men slip more the more food is on the floor.
- Bank: no fighting and no floor weapons. Supermarket map: no floor weapons.
- The rob-or-spare choice ignores taps for 0.8 s (a punch landed on Rob and put the owner in jail).
- Stable names come from a list of normal names; old saves' rival stables are renamed on load.
- Ground weapons last 3 uses, not 1 (saved ones are topped up). Durability was never removed.
- Supernatural men: a skull rises off their hits, purple mist at their feet, now and then a grim line.
- The battle menu lists only what he can do now; no button starts yellow and special actions lost their gold glow.

Filed from the session: #213 to #227. The big ones: #223 (a manager-led story; owner's idea, open questions),
#222 (hospital), #220 (bank), #221 (supermarket clerk with a mop), #216 to #218 (fighting on the floor), #219
(first matches against a bad style matchup), #226 (the player out-damaged), #225 (tap things on screen), #224
(dives and apron moves), #227 (painted reaper), #229 (resting is never worth it; now offered only when tired).

## Plan for the moves (owner pick, December 26)

Painted two-man moves are parked (#206). Instead: impact first, then the move tree (#210, `docs/move-tree.md`):
one base move per family, the owner judges each base on all four bodies, and the family follows it.

**0.69.0, impact (#209):** the pause on contact, camera shake and sparks scale with the move's power
(`src/systems/impact.ts`): jabs stay quick, finishers land with a big pause. Watched: jabs, body slam and meteor
powerbomb at three sizes. Shake and pause are hard to see in stills; the owner has not felt it yet.

## 0.68.0: the moves are back to v0.57.0's

Every two-man painting is off (`PAINTED_WINS` in `src/data/moves/pairs/winners.ts` is empty), so every move plays the
animation it had in v0.57.0, the last release before the paintings. The move data is byte-for-byte v0.57.0's.
Kept from later releases: holds stay locked across turns, now resting at the hold's crowd beat with the hold fully on
(`src/data/moves/held.ts`; it froze half-way, kneeling, before). A held pair shakes instead of standing up (#196). A
throw-out goes over the nearest side (#197).

Watched in matches against a v0.57.0 copy: snap suplex, body slam, cyclone suplex and fisherman buster are the same
animation in both. Camel clutch at all three sizes, anchor armbar and a throw-out on desktop. Not watched: every
other move one by one, and tag matches.

**Next:** #206, bringing back the paintings worth keeping, one move at a time and only with the owner's pick. The
audits name the candidates. Also #198 and #199. `release/restore-moves` and `release/heads` are superseded.

## What the owner has said about this (all current)

- **Best wins, not newest.** A new painting or animation replaces an old one only if it looks better in the game.
- **Quality before features.** Show the change on every body type before shipping it.
- Questions to the owner: short, multiple choice, a few big answers. They have ADHD and are often on a phone. Do not
  ask them to choose what to work on. Too much UI is a defect.
- Release verified work without asking. No ending for the game yet.
- Art is painted (Gemini in Pillowfort), never drawn in code. Men and women never fight each other.

## Reported defects

- #196 held men stood up during the struggle: fixed in 0.68.0.
- #197 a throw-out walked to the far side: fixed in 0.68.0.
- #198 men change size between pictures and get cut off. The walking sprites draw lean and giant at about the same
  height; the paintings draw a giant much bigger. Painted gear also differs from the walking sprite's.
- #199 Irish whip is awkward and heads sit wrong.
- Scattered body parts and things moving across the screen: gone with the paintings in 0.68.0 (not seen since in
  the filmed matches). The move-vote page that showed them is removed (0.70.0).

## Move votes (removed in 0.70.0, owner's request)

The votes that came in: snap suplex, fisherman buster and cyclone suplex, "both bad" on all four bodies. The suplex
family is first in line for the move tree (#210). The move tree page replaces the vote page.

## State

- `main` is 0.67.x. Every merge bumps `package.json` and gets a tag. The pull request check rejects changes to
  `dist/` unless the branch starts with `release/` or `batch/`.
- **The phone copy** is a private claude.ai page that only Claude can update. It holds the latest release. Use `pnpm dev`, or set
  up other hosting.
- Work is one issue per item; [#8](https://github.com/JoshCLWren/suplex-saga/issues/8) is the index.
- **Pull requests open:** #190 (head fix for the paintings; **do not merge** without the owner's pick), and duet's
  #192, #193, #195, #200, #202. Duet agents follow [docs/duet.md](./docs/duet.md); Claude merges them again;
  the duet agents may still be running; the owner relays to them.
- **Branches:** `release/restore-moves` (above), `release/heads` (older parked work, includes #190; superseded),
  `art/two-man-suplex-test` (all painted source art), `archive/local-scratch` (untracked experiments from the local
  machine: `art-review/`, `trial3d/`).
- **Art orders:** Pillowfort project "Suplex Saga", sent from the owner's Firefox (share it with `~/.local/bin/ff-tab`).
  Orders are in `docs/guides/*_order.txt`. Everything sent by December 26, 9:00 AM had finished painting; the last
  batch (91 files: title, career, team and manager art) is not downloaded. **Never press Publish, Update or
  Unpublish** there; copy only new art from the zip, whose game code is older than this repo.
- Claude's hourly job is cancelled. No Claude subagents are running.

# Earlier notes

## Morning of December 26 (before 0.68.0)

The owner said the moves got worse from December 25 to 26: scattered body parts, men changing size. 0.58.0 to
0.64.0 had swapped 40 moves to two-man paintings, shipped after watching only some. 0.68.0 undid that.

## 0.67.0 (December 26)

Move votes: `#moves` (or the title button) played every move live with a vote per body. Removed in 0.70.0.

## 0.66.0 (December 26)

Duet's first six merged as one batch (#107, #108, #110, #111, #113, #114). Release branches are named `release/` or
`batch/`, or the pull request check rejects their `dist/`.

## 0.65.0 (December 26)

Submission holds stay locked across turns (#120): `src/systems/holds.ts`. Played in headless Chrome: escape menu,
reverse, wrench, let go, tap out. Not watched: switching holds, a partner breaking one up, holds in tag matches, a
phone. The checklist is now one issue per item.

## Duet agents (December 26)

Career #97 (PR #110): the promise clock keeps running in jail. The warden lists every inmate. Bail alone or a successful riot leaves a revenge rival available to fight. Tested both routes through fulfillment. Checked the desk and bail dialog in isolation at three sizes. The full walk to the desk and riot fight still need a playthrough.

Three agents to start (quality, career, moves), from issues with `lane:` labels: [docs/duet.md](./docs/duet.md). Claude Code merges
and releases.

## December 25 morning

The owner's rulings are in section 13 of `game-design.md`; open items are the open issues.
Release each finished piece without asking. Never click or type on the owner's desktop while they are at it:
put art orders on the clipboard (`docs/guides/*_order.txt`). Collected: ringside floor paintings (in the game since 0.51.0: src/systems/ringside.ts). Waiting on: breathing loops (docs/guides/idle_order.txt). Was: ringside floor paintings
(`docs/guides/ringside_order.txt`, sent to Gemini December 25).

## Start here: waiting on the owner

The owner has ADHD and asked where their recurring asks stand. Keep this table current and answer from it.

| Ask | Status |
|---|---|
| Moves look weird (all of them) | Not fixed. Only the camel clutch has had the owner's hand on it |
| Move editor tools | Done |
| Editor local, hosted, claude.ai | Runs all three; not put on a web host |
| Layers per step | Done (0.33.0); the owner has not tried it yet |
| Pose editor (bend or move limbs) | Removed in 0.40.0 at the owner's request; painted base moves instead, docs/suplex-order.md |
| Base moves others inherit | Draft list only, `docs/move-tree.md` |
| Shared animations between moves | Same draft; not built |
| Agents fixing moves with the editor | Not tried |
| Faces | 24 in the game; new ones not all seen in matches |
| Body types | 8 concepts in Gemini, not in the game |
| Custom poses per move | Not started |

**0.36.0, vertical suplex:** painted (lock, lift, hang, crash), frames `POSE.VERTICAL*`, `vertical_*.png` (the
opponent was painted facing left and is mirrored by `build-doll.py`; its colour labels need `VERTICAL_FIXES`). Not
used since 0.40.0: the owner chose Astra's snap suplex and superplex for every build. Cyclone and fisherman still to do.

**0.38.0, Astra's moves and layers:** Astra (`codex exec -m gpt-6.3-astra -c model_reasoning_effort="low"`)
reanimated 85 moves (0.37.0; the owner judged them better) and then drew the behind-layer loops in `cuts.json` from
gridded pose pictures (`-i`), for all seven poses that tuck. The owner chose its loops over theirs and Claude's. About
25k tokens for the loops, 300k for the moves. One loop set serves every build; only average has been looked at.

The owner lets agents drive their Firefox with `xdotool` when they are away (screenshots see the whole screen).

## Back to 2D (December 24)

The owner tried the 3D trial and chose to stay with the 2D game: the moves were stiff, arms went through bodies of
other sizes and the faces looked bad. Do not continue it unless asked. It stays on branch `trial/3d`, unmerged.
Hand-keying 3D moves was the weak point. Bought paired animations and Fire Pro Wrestling World were raised as
alternatives; the owner picked neither.

**0.33.0:** layers are set per step (`cut` and `tuck` on a body key); `cuts.json` is only the starting loops for a
pose. Base moves are still only the draft in `docs/move-tree.md`.

**0.32.0:** the editor runs locally (`pnpm editor`), on any static host, and on claude.ai; see
`tools/move-editor/README.md`. It gained redo, copy and paste, arrow-key nudging, looping, a next-step ghost, motion
paths, a draggable timeline, zoom, pin, lock, all four body types and "later steps follow". The owner expects agents to
fix moves with it: `tools/move-editor/edit.ts` holds the edits as plain functions.

**0.30.0:** the editor has Snap to mat, Same height on every step like this, Grid (drags snap to 0.05) and a ghost of
the last step or (0.31.0) of all earlier steps. The owner's camel clutch and loops (kneel, reach, sitpull, stand) were copied into the game.

**0.29.0, layers:** the move editor's Layers tab: drag a loop round part of a pose and it draws behind the other man on
the steps marked `tuck`. Loops are per pose (all builds) in `src/data/moves/cuts.json`; the editor saves new ones to
its `cuts` collection as `{pose, loops}` with `loops` a JSON string. Only the camel clutch's far leg is done. Seen in a
match with `GPU=1`; without it headless Chrome drops parts of sprites in some frames. Clothing colour maps do not
separate near and far limbs, so loops are drawn by hand.

**0.28.0:** 16 new faces (24 in all). Seen cut out and on the new-game screen's build, not one by one in a match.

**Next:** the owner wants to fix the moves in the move editor (updated December 24, private claude.ai page) and wants
a base-animation tree with class inheritance: see [docs/move-tree.md](./docs/move-tree.md), drafted, not built.
Read the editor's `moves` collection before republishing it. The owner said **all** the moves look weird.
Then body types (8 concepts in the owner's Gemini chat "Wrestler Sprite Sheet", not downloaded), then custom poses.

Art tools have free allowances with limits: Pillowfort and the Gemini app. AI Studio's Nano Banana costs money.
Open Chrome only when needed and close it afterward.

## German suplex (released in 0.23.0)

Eight painted poses plus armless bodies and near arms for A1-A4, average build only; other builds play the
old move. `src/data/moves/painted.ts` holds the keys, `parts/german_average.png` and `german_layers.png` the
art, `MoveStage.wrap` draws the arm over the opponent. Owner approved it ("release, move to necks").
Weak spot: the landing (A4 + D4) is hard to read. 
**0.24.0, necks:** heads end at the jaw (`parts/faces.png`) and sit on the body's neck or stump
(`HEAD_NECK_X/Y` in `paperDoll.ts`), normally drawn over the body. All eight average first-sheet bodies have
painted necks; the other sheets looked right on their stumps, so they were not reordered. Pillowfort also painted
region maps (`*_map.png`) on December 23; they are in its project, not imported or wired in.

**0.25.0, moves from footage:** every move but the painted German suplex has new keys in
`src/data/moves/real/` (`strikes`, `slams`, `mat`), which win over `library.ts`; `edits.json` still wins over
both. Film a move without playing a match: `node tools/playtest/film.mjs <id>...`. Much of the footage was poor
and some moves had none, so those rest on knowledge of the move. Weakest: tornado neckbreaker, volt
hurricanrana, flying shoulder block, elbow smash, low blow. Most "passable" moves need a new painted pose
(listed on #8). Seen in a real match: body slam, superplex, camel clutch.

**0.27.2:** old and gaunt faces and grey or platinum hair are rare (`FACE_ODDS`, `HAIR_COLOR_ODDS`).

**0.27.1:** dropkicks jump straight up tucked, then level out (owner saw a strange arc).

**0.27.0:** contact and likeness pass after the owner said the moves float, miss and do not look like their
namesakes. Fixed: big boot, superkick, running big boot, both lariats and the Irish whip (the victim falls where
he is hit instead of riding the arm), low blow (kneeling strike, was a flying kick), powerbomb lifts,
sledgehammer (now swings overhead), forearm to the back, shoulder block and two leg holds. Check moves with
`node tools/playtest/contact.mjs` and `sheet.mjs`. The owner asked for no subagents.

**0.26.0:** moves play faster (`MOVE_TEMPO` 1.1, was 0.65; owner found them slow). A key with `fx: 'rope'`
now holds the man in the side ropes while they stretch and spring back (`ROPE_GIVE_MS` in `MoveStage.ts`), and
rope positions no longer drift while a move slides to fit. The owner also called the new moves "weird"; which
ones is not yet known.

## December 23, evening (0.16.0 to 0.21.0)

Done: brawls have no pins or referee; staff (`STAFF` in `roster.ts`, posts in `scenes/roomStaff.ts`) are the same
men at their counters and watching their fights; doors are walked through; stables dress alike
(`gameState.inStableGear`); `POSE.STAND` from `parts/stand.png`; shadows sit under the soles (`solesY`);
moves play at `MOVE_TEMPO` and the near ropes fade while they do.

Next, from the owner's playtests: moves still need work (issue #8 items 20, 21, 107), double teams (24),
painted cage (58), police cap from behind (90), a gripping hand (114).
The owner wants every open item worked through, not a partial batch.

## Where things stand

0.13.0 put the six painted rooms on the map (floor lines and solid furniture are in `src/data/rooms.ts`), the painted
alley behind street fights, and the stadium without painted pyro. Pyro now fires off the corners at the bell and the
finish only; the finish burst was fired by hand, never seen at the end of a real match.

0.13.1 fixed the cell bars, the necks, colour patches in floor poses, and moved the part buttons beside the wrestler.

**0.14.0 (checklist 83, 84):** police wear a uniform and cap, loudmouth fans
a T-shirt and jeans. `appearance.outfit` picks painted sheets `*_fan` / `*_cop` (`dressedAsFan` / `dressedAsCop` in
`paperDoll.ts`); each outfit is painted on one build's poses.  The cap is not
drawn when a cop is seen from behind (checklist 90).

**Women (owner ruling, December 23):** see section 2 of `game-design.md`; checklist 88, 89.

**December 23 playtest (checklist 91-111):** 0.14.1 fixed the jail loop (94, 111 and the wrong spot after a lost
fight). 0.14.2 fixed 91, 92, 93 and 95.
Do the rest of that list before the older items below (owner: "all, you decide").
Rulings: brawls and street fights end by knockout or giving up, with no pins or referee; you leave a place by
walking through its door and come out in front of that building. The owner's screenshots land in
`/mnt/bigdata/downloads`.

## Do next, in this order

1. **Double teams (24).** `executeTandemAttack` in `src/scenes/BattleScene.ts` is one generic rush called
   "DOUBLE TEAM SLAM". Give each a name and its own look, and show the name on the button before it is picked. Earned
   team moves in `src/systems/relationships.ts` play through `executeTeamMoveAnimation`.
2. **Ropes move when hit (25).** `ropesImage` and `frontRopes` in `BattleScene` are separate layers, but the same ropes
   are also painted into the background, so a wobble shows a double. Idea: have `build-ropes.py` paint them out of
   the background first.
3. **Watch what is built but unseen:** 8 tag slap, 11 run-ins, 12 humiliation, 14 star ratings (measure how rare 5 is),
   15 referee's distance, 16 elbow drop near the ropes, 17 crowns, 75 rival managers, 76 spotter save, 77 cage managers, 31 BODY button in the look editor, 46 no "Round".
4. **The biggest complaint left: 20 and 21.** Moves must visibly connect, and men must not overlap badly. Film real
   matches with `tools/playtest/acts.mjs`, look at the frame of impact, and fix the keyframes in
   `src/data/moves/library.ts`.
5. Then the other open issues. Nothing is tracked only here.

## Known problems

All are in issue #8: 61 to 63 (Smelling Salts in tag matches, street referee, dojo ring ropes), 64 (old pages on claude.ai),
45 (difficulty unmeasured), 65 and 66 (injuries, cops).

- For 61, one idea: offer the salts on a downed man's skipped turn.
- For 64, and for ordering art or releasing, follow the skills in `.claude/skills/`.

## How the owner wants it

- Gemini paints; code never draws characters. All wrestlers are male. No real wrestlers' names or likenesses.
- Show, don't tell. Every choice in a match needs an obvious animation of its own.
- No mini-games in matches, no rounds, no hard-coded names, no scattered magic numbers.
- All rights reserved, and it may be sold, so add nothing whose license forbids commercial use.
- Short updates. No pull requests left open.

## Checking work

`pnpm check` covers rules only. For anything on screen, run `pnpm build` and the scripts in
[tools/playtest](./tools/playtest/README.md) at all three sizes, and look at the pictures. In tests, never fix
`Math.random` to a constant: Phaser names textures with it.

## Art painted December 25, not yet wired in

| Art | Files | Still to do |
| --- | --- | --- |
| Separate ropes | `ring_*_bare`, `parts/ropes_*` | Wired in, 0.57.0 |
| Tapping out | `parts/tap_*` | Wired in, 0.54.0 |
| Managers | `parts/managers_walk_*`, `managers_ring_*` | Wired in, 0.55.0 |
| Supermarket | `arena_grocery`, `parts/food*` | New brawl setting; throw food off the shelves |
| DDT | `parts/ddt_*` (all four builds) | Wired in, 0.56.0 |
| Contests | `parts/contest_*` | Arm wrestling and taking a punch against loud fans |
| Breathing | `parts/idle_fan_cop`, `idle_banker_grocer`, `idle_referee` | Cut and play |

## Painted two-man suplex (0.58.0, December 25)

Snap Suplex, when it lands, now shows the painted pair for all sixteen pairings of builds: `scripts/build-pairs.py` cuts
the layers into `assets/sprites/pairs/` and `src/systems/pairArt.ts` colours them, adds each man's head and stacks them. The art is fetched at the bell, never at boot (0.58.1: loading it all at boot stalled the game).
A dodge or block still plays as written. It replaced the average-only painted snap suplex.

The art for the other 43 moves and the base poses is painted but not wired in; it is on the local branch
`art/two-man-suplex-test` (394 MB, never pushed). 81 files are still to paint: `docs/guides/redo_order.txt` on that branch.
Pillowfort's image quota stopped them, and the Antigravity (Nano Banana) quota is used up until about January 1.

Faults still open after an Opus review of the pictures (most need repainting): grips miss on some mixed sizes in
pictures 2 and 5, the far arm looks detached in picture 4, and the shadows and name arrows stay put while the painted
pair moves.

**Loading (0.60.0).** Source art for building wrestlers is loaded with `systems/loadImage.ts`, never through Phaser:
Phaser uploads all it loads to the graphics chip, which stalled phones at boot. Still open: the four staff outfits could
load on demand, and rooms, arenas and manager sheets (about 300 MB of textures) could load when a match is booked.

**Supermarket food (0.59.0).** In a supermarket brawl either man can pull food off the shelf and throw it: eight foods, painted whole and burst, the mess stays on the floor. `src/systems/food.ts`.

**Jail guard (0.60.0).** The jail desk has TALK TO THE GUARD: gossip, autograph, mouth off, bribe. `src/systems/guard.ts`. Autograph and mouth-off work once per arrest.

## Painted two-man moves (0.63.0)

40 painted moves play in place of the old keyframe animations (0.64.0: where a head would miss its body a
neighbouring picture is held; five moves wait on #118 and play their old animation); a blocked or dodged one stops at the grab.
`scripts/build-pairs.py` builds them all (about 10 minutes) into one `.bin` per move and build, reading sheets it
does not find in `assets/sprites/parts/` from the local branch `art/two-man-suplex-test` (pushed December 26).
Head angles are measured by matching; the suplex and body slam keep hand-read ones. Strikes, kicks, weapon swings
and dives have no painted sheets wired yet (base art is on the art branch).
