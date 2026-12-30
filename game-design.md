# Suplex Saga
## Game design document • product direction revised December 30, 2026

**Pitch** • Create a wrestler in a world of 64, pick a manager, and follow his story while you hold a stable
together. The guy who spots you at the squat rack might save you in a street fight, walk out over a broken promise,
then show up across the ring wearing your belt.

**How to read this** • This is the source of truth for how the game should play. **Rulings** are Josh's
decisions, dated. **Proposals** are how something works now and can be tuned. **Open** items name an issue and are
not settled: ask Josh with multiple choice, never decide them yourself. When a ruling changes, rewrite the text
it replaces instead of adding a new section; git history keeps the old wording.

**Current direction (Josh, December 30):** playable, visually convincing and coherent 3D wrestling first ([#8](https://github.com/JoshCLWren/suplex-saga/issues/8)). The typed move-file editor supports the game, not the reverse. No paint-over, old 2D asset fallback or new Blender move workflow. Use source-quality curated OpenGame characters; current models are placeholders. Independently review; no model reviews its own code.

### The test that the game works (ruling, December 26)

First playable slice (proposed #8): at 390×844, choose a believable fighter and manager, enter the city, book and finish a complete match with a useful set of visually convincing legal moves, see the winner and return to the map. Inspect real model appearance, actual rendered ring and referee/managers, framing and transitions, valid NPC encounters and visible outfits. Then complete the original Dec 26 career test: new game on a phone, pick a manager, and play his first chapter to its end. The chapter should touch the stable, a
promise or betrayal, the city, a booked match and the rankings.

## 1 • A career

1. **Create.** Choose a named adult OpenGame placeholder wrestler who looks like a believable pro wrestler/fighter
   from the curated roster. Choose a stable name and a fighting type with readable strengths/weaknesses. Any appearance
   customization offered must visibly work on the chosen 3D model (Dec 28–30); the dressing mechanic remains open.
2. **Pick a manager.** Nothing starts until you do. The manager you pick decides the storyline: his story gives the
   next goal and points the way (ruling, December 26).
3. **Chapters, no end.** Each manager's story is a chapter. Win one, pick the next; the career carries on (ruling,
   December 26). **Open (#223):** what each manager's story is, whether he can be changed mid-chapter, and what
   stays open while a chapter runs.
4. **Recruit, prepare, travel, wrestle.** Price a new partner, train, dress the team, cross a city where other
   stables keep fighting, and read each card before the bell.
5. **Live with the finish.** Celebrate or humiliate, collect the purse or pay for the loss, and see who gained
   ground. A belt attracts trouble.

## 2 • One roster everywhere

- Each new career draws 64 from the curated eligible adult OpenGame roster, with their own names, look, source-quality
  geometry/textures, stats and one or two styles (Dec 28–30). Any eligible wrestler can be drafted, become an ally or
  an enemy. Stable names are normal names from a list (Dec 26).
- **Persistence.** The draft, city, jail, rankings, ringside and matches refer to the same person: look, style,
  stable, injuries, loyalties, promises, items, sentence and titles survive save and reload. A jailed man is not
  also walking around the bank.
- **Roster eligibility (ruling, Dec 29):** adult men and creatures (including robots, monsters and animal-headed), no
  children or women. The former women-only noncombat/future-division plan is superseded. Dec 30 curation prioritizes
  characters who look like pro wrestlers/fighters; referee and managers use the same asset system.
- **Conversations (ruling, December 23).** Whoever is talking is shown large, face first, with a short line and
  answer buttons. Menus are art and character driven: you see who you are dealing with (December 25).
- Proposal: detect lookalikes by silhouette and face, not only exact duplicates.

## 3 • Stable life and a moving league

- Everyone roams. A meeting can become an offer: cash, a real item, a good fight or a promise. Show the terms. A gift
  you don't have fails and changes nothing.
- **A promise is the rule (ruling, December 23).** Do exactly what you said within the matches shown (3 or 4). Only
  a win that does the thing counts: revenge means beating that man. Run out and he turns on you. If it becomes
  impossible through no fault of yours, it is called off.
- **A jailed target (ruling, December 26).** The promise still counts down. Bail him out or break him out so you can
  beat him (#97, #204).
- Partners who win together build loyalty and unlock team moves. A neglected partner can double-cross the leader and
  take members with him. Show who is at stake before the match.
- Stablemates follow you, pick up weapons, defend each other, and can fight each other. You can take a side,
  separate them or smooth it over.
- Rival stables fight on their own; their results move the rankings even when you sit out. The news feed explains
  changes.
- **Run-ins happen only with a reason** (ruling, December 25): a feud, a betrayal or a courtship, and a dialogue says
  why. A friendly run-in is followed by that stable's pitch; turning it down risks an enemy.
  **Proposal (#173):** the pitch is an alliance. Shake and that stable does not ambush you for 3 matches, one alliance at
  a time; say no and half the time the man who ran in holds a grudge.

## 4 • Training, gear and managers

| Activity | How it plays | What it gives |
|---|---|---|
| Heavy bag | Alternate left and right punches against a quota; stop to recover. | Striking. Helpers have a bag coaching score. |
| Squat rack | Time the descent, bottom and drive of each rep. | Strength. A dropped bar risks a neck injury carried into matches. |

Training drills may be timing games; matches may not (see 5). Every stablemate shows a helping score per drill.
Spend earnings in the Closet on gear, colors, outfits and themes where the 3D character can show the choice.
Disable unsupported/no-effect options pending a real dressing mechanism (Dec 30); exact customization design remains open. Protein shakes, Electro-Bolt and salts are
recruiting gifts and can also be used between matches for a bit of stamina or health, never in the ring (ruling,
December 27, #182).

**Managers (ruling, December 25).** They act like wrestling managers: distract the referee (picking their own
moment, more often if shady), cheat for their man or let him cheat, pep talks, slipping him a foreign object such as
brass knuckles. They move on the apron, cheer their man and heckle the opponent and referee. They hand over **no
drinks or medical items**. Each manager specializes (training, cheating, popularity or income) with a drawback of
comparable weight, shown before hiring and in the rankings. A manager is also the storyteller of your chapter (1).

## 5 • Matches

**Real pro wrestling rules (rulings, December 22 and 23).**

- Sides are fixed at the bell: a 2v1 stays a 2v1. No substitutions. Tag partners wait on the apron outside the ropes,
  tag in with a visible hand slap, and take two turns each. A beaten man's partner can't come in for free. Cages,
  street fights and the Gauntlet have everyone inside.
- **No rounds.** Sides alternate turns until somebody wins; the game never shows or mentions rounds. A man out of
  stamina gets a second wind once both sides have gone.
- **Zero health is not a loss.** He goes down and must still be pinned, made to tap or thrown out. If nobody finishes
  him in two enemy turns, he gets up with a little health.
- **Submissions win matches.** Everyone knows a basic hold. **Holds stay locked** (December 26): the man in it can
  reverse, break free, reach the ropes or tap; wrung dry, he passes out. The holder can wrench, switch holds or let go.
  A tap-out happens while he is still in the hold.
- One fall wins a team match; elimination is its own labeled booking.
- Pin drama: worn-down men struggle to kick out; fresh partners can break a count at a cost. Show kick-out, save and
  fall differently.
- **Cheating.** Dirty Heels cheat and can be caught and disqualified; clean rivals never cheat.
- **Titles never change hands on a disqualification or a count-out** (December 23 and 25). The win still counts.
- **Show the finish.** The referee counts, disqualifies and raises the winner's arm before any results card. A win
  with no referee gets real fanfare that says why and how you won (December 25).
- **Five stars are rare.** Every match shows its rating.

**Moves in a match (rulings, December 23).**

- No mini-games. The right move for the situation, plus stamina and damage, decides whether it lands.
- One menu with everything he can do **now**; it changes with the rival standing, down, turned or on the top rope.
  Moves he can't use are not listed (December 26).
- Every move has a price (stamina, plus momentum for big moves) and conditions. Rivals pay the same and obey the same.
- Every wrestler can run the ropes (reaching the ropes) and has a top rope splash. A fresh rival can dodge; a downed
  man can't, but may get up or roll away while you climb, more likely the fresher he is (December 25).
- Weapons are held in the hand and have their own swings.
- The whole ring is always in view; the camera pushes in for a move and pulls back.

**Outside the ring (rulings, December 25 and 26).**

- Fights can leave the ring onto a separate ringside screen. Throw-outs go over the top rope for real, and getting
  back in is shown (#213).
- Count-outs depend on venue and stipulation: stadium 10, indie hall 20, warehouse and hardcore none.
- A man thrown out can fight on the floor with moves and what's at ringside: a chair, the ring bell, a table (#216 to
  #218). In a normal match a weapon is legal only if the referee misses it; he may see it and disqualify, and a manager
  distracting him lowers the chance. Hardcore and street shows: always legal.
- Rivals should dive, go up top and use the apron too (#224).

**Bookings.**

| Booking | Rule |
|---|---|
| Singles, teams, trios, handicap | Fixed sides, first fall wins. Established pairs earn team moves. |
| Elimination | Each fall removes a man; remaining sides stay visible. |
| Gauntlet | 20 random men enter one at a time; out only over the top rope. Last man wins. |
| Battle Royal | 10 men at once; out only over the top rope. If you go out, you watch the rest (December 24). |
| Steel cage | Pin, tap-out or escape (two climbs; the other man can pull you down). |
| Hardcore | Weapons legal; no disqualifications, no rope breaks. |
| Street / area fights | No referee, no pins: knockout or giving up. Only rivals give up on their own; the player runs away by choice (December 26). |

Preview opponents, sides, fees, stipulation, weapon legality and win condition. Show any cash shortfall.

**Proposals (tunable).** Hits, takedowns and playing to the crowd earn momentum; everyone regains some stamina each
turn. **Ruling (December 27, #229):** an empty tank takes 30 points off your chance to land, and a rival's. Resting is offered only when it gives back at least 10 stamina. Diving takes two turns (climb, jump). A
man put down or turned around may lose one turn, never two in a row. Repeating a recent move makes it less likely to
land. One hit takes at most 38% health. Holds can't make a man tap above 42% health unless he is beaten. Rope breaks
save pins and holds more often with stamina left; none in hardcore, cage or area matches. Rivals start about even
and get tougher with each of your wins, up to a limit. **Open (#226):** the player is out-damaged in most matches;
rival bonuses and the style chart cap need balancing. Your resisted
blows are now raised to mirror the cap on a rival's bonus.

**Ruling (December 27, #219).** Until your third win, a quick fight passes over teams whose lead counters yours: he
resists everything you have, or hits you for double. Picking a rival yourself is still your choice.

## 6 • Moves and animation

- **How moves are made (rulings, December 28–29).** A move is posed in its move file (see below), on the 3D roster
  men, and checked automatically: no floating, no sliding feet, no bodies passing through each other beyond the capped
  overlap of a lock-up. Matches play as the 2D game did with 3D men and 3D moves. Wrestlers get only moves that exist
  in 3D, in every match (#527); unposed moves stay hidden drafts.
- **Impact.** A pause, a shake and sparks that scale with the move.
- **Move tree (#210, #250).** One base move per family that the rest follow, judged by Josh on all four builds
  (#288).
- **Best wins, not newest (ruling, December 26).** A new painting or animation replaces an old one only when Josh
  has seen both in the game and it looks better.
- **Moves are files (Josh, December 29).** Every move is one fully typed JSON file that any LLM can tweak, fix and
  make; the game loads all of them at launch and can import one; no move is hard-coded. The move editor poses roster
  men and writes that file (`docs/plan-move-editor.md`).
- Everything selectable has its own clear animation. Show, don't tell.
- Props and moves must visibly align in the real 3D presentation (the DDT, a carried weapon in the hand, apron stance).
  Fix the authored move or 3D posing/assets, not a 2D replacement.
- **Standing by (ruling, December 26, 3D implementation):** Every character breathes and shifts while standing, using
  the same 3D source model.
  Fresh men shift their weight now and then, tiring men breathe every few seconds, spent men heave. Never dead still,
  never heaving while fresh.
- Supernatural men get a visible cue: a skull off their hits, mist at their feet, a grim line now and then, and a
  painted reaper behind them on their signature and other big moves.

## 7 • Twelve wrestling styles

Show expected effectiveness when choosing a move and explain the result afterward. Dirty Heel is a combat style; any
style can build a moral history.

| Style | Matchup identity |
|---|---|
| Strong style | Chops down giants, powerhouses and dirty heels. |
| High flyer | Evades strikers but risks getting caught by giants. |
| Technician | Outthinks strikers and hardcore wrestlers. Dirty heels foil technique. |
| Submission | Grounds flyers and ties up brawlers. Powerhouses resist. |
| Brawler | Thrives at close quarters. Cannot reach flyers. |
| Powerhouse | Slams giants, overwhelms showmen and shrugs off chairs. |
| Giant | Catches flyers but exposes the legs to strong style. |
| Hardcore | Punishes showmen with brutal props. |
| Showman | Crowd comebacks beat strong style and dirty heels. |
| Dirty heel | Beats technicians and supernatural opponents with tricks. |
| Supernatural | Ignores strong style and jobber attacks. |
| Jobber | Has no super-effective offense. |

**Required dual-style tests.** Strong style deals 4× to Powerhouse/Submission. Supernatural/Giant ignores Strong style
and Jobber but is weak to Dirty heel, Powerhouse, Brawler and Supernatural. Dirty heel/High flyer ignores Technician
and Brawler. Multiply both defensive modifiers; immunity wins.

## 8 • Reputation, money and belts

- Face and Heel are tracked separately, apart from popularity, cheating skill and loyalty. A beloved cheat can stay
  beloved while gaining Heel points.
- Two randomized goals at a time, one Face and one Heel, with permanent rewards such as stable size, salary or stats.
- Cheating can win a match or injure; getting caught risks a DQ. Repeated dirty play hurts popularity and purses.
- Title shots come from popularity or a promoter bribe; show which route unlocked it (#99).
- Champions wear the belt, defend it across venues, earn more and attract more attacks.
- Injuries carry into the next match and the city until healed (#147). A man knocked out goes to the hospital
  and misses 1-3 matches by how bad it was; you can pay to check your own man out early; this adds to the injury
  rules (ruling, December 27, #222). A rival's match injury heals after his next match (ruling, December 27, #194).

## 9 • The city

Map interactions and combat must obey consistent eligibility and consequences (Dec 30): NPC punches/kicks must not
contradict what wrestlers can do in the ring or continue incoherently after a match loss. Existing purposeful
scuffles and feud booking remain; the exact change to map combat is not settled. Weapons found on the ground last 3 uses; signature weapons track
wear (December 26). Everyone, not only fighters, has non-combat actions: shop workers, stablemates, rival wrestlers,
your manager (December 25).

**Street fights with wrestlers start a feud (ruling, December 26).** Squaring up with a wrestler on the map is a short
scuffle that gets broken up, then books a grudge match. No knockouts and no robbing: nobody on the map can be robbed (ruling, December 27, #172).

| Place | How it plays |
|---|---|
| Dojo | Train, recruit, meet roaming wrestlers. |
| Arena | Walk through the venue and enter booked matches. |
| Streets | Loudmouth fans are never fought or pinned: arm wrestling, taking his best punch, a feat of strength, or talking him down, mean or nice (#171). Wrestlers: a scuffle that starts a feud. |
| Jail | No random fights. Talk to guards (gossip), bribe, sign an autograph or mouth off. Bail is always available. A riot or breakout is a planned event you can start, with a real fight and consequences (#231); cops chase after a breakout (#148). No chair at the guard desk. |
| Bank | No fights and no floor weapons. Bystanders and wrestlers wait in line. Savings at the teller, a loan shark in the corner, a heist only as a job planned with your stable. A booked match there is still possible (#220). |
| Supermarket | A food fight: food only, men slip more the more food is on the floor. A clerk with a mop cleans up and grumbles ("It's a living") (#221). |
| Hospital | Where knocked-out men go, for 1-3 matches (#222). |

**Arrest.** A popup explains the arrest, sentence and bail. The cellmate can become a friend or enemy and remembers
you. Proposal: sentences grow in Fibonacci minutes (3, 5, 8, 13, 21); Face buffs shorten them. Free stablemates can
start the riot that frees someone (#231).

You leave a place through its door and come out in front of the building. Men are sized to the doors.

## 10 • Art, motion and phone play

- Source-quality OpenGame 3D placeholder wrestlers/fighters with expressive readable faces and limbs, bright sharp
  3D presentation and synth-rock themes. Same source asset system for referee, managers and other people. Avoid
  indiscriminate texture/geometry reductions; evaluate actual rendered assets. Test the shortest and
  tallest bodies in one ring: the top rope falls between navel and head. Everyone faces either way; walking moves
  arms and legs; both men react to contact.
- A suplex shows grip, planted feet, lift, rotation together, impact and release. No sliding, no loops, no pins hidden
  behind the command panel.
- Game: portrait, landscape and desktop; prove a full real-model phone match. Editor: fine posing desktop-first,
  preserving phone-width loading, viewing, scrubbing, export and local history; no requirement for comfortable fine posing on phone. Reserve real 3D ring space before placing controls. Every hover detail has a tap
  equivalent; tapping a thing on screen should use it (#225). Encounters pause while a menu is open, and no one steals
  a pending choice.

## 11 • Open questions

| Question | Issue |
|---|---|
| Each manager's story, changing managers, what stays open during a chapter | #223 |
| Balance: the player is out-damaged | #226 |
| How a jail riot starts and what follows | #231 |
