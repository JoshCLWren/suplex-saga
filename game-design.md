# Suplex Saga
## Game design document • December 22, 2026

**Pitch** • Create a wrestler in a world of 64 and try to hold a stable together long enough to win a championship. The guy who spots you at the squat rack might save you in a street fight, walk out over a broken promise, then show up across the ring wearing your belt.

**Design basis** • Josh’s Pillowfort log. Line numbers refer to the original pasted Markdown. The latest explicit requests govern. The sections below describe intended play. Gemini’s completion messages are claims. The playtest records one run before the final reported fixes. Sections 1–10 were written without inspecting the source or a build. Section 11 records what a later check of V11 found.

### The match that tells us whether the game works

The tester drafted Carlos Graves, promised Rocco Blaze revenge and beat Solar Vipers. Continue from that save. Who did Carlos promise to go after? Can he find that wrestler in the city? If Carlos keeps taking lucrative matches instead, can Rocco turn on him and take another member along? Can Carlos see the fallout in the rankings and meet Rocco again as an opponent?

Only the draft, pact and victory were observed. Everything after that is a proposed acceptance test. It connects the parts of the game most easily lost when building one menu at a time.

## 1 • A career in six decisions

1. **Create.** Make a wrestler you recognize at a glance. Learn his strengths and see who could shut him down.
2. **Recruit.** Decide what a new partner is worth. Money is easy to price. A revenge promise might put you on a collision course with the champ.
3. **Prepare.** Choose a spotter, train, dress the team and weigh the manager’s downside. Leave enough cash for entry fees or bail.
4. **Travel.** Move through a city where other stables keep fighting. Decide whether to intervene, run or risk an injury before the bell.
5. **Wrestle.** Read the announced lineup and rules. Spend stamina to gain an advantage, save enough to break a pin and decide whether cheating is worth the risk.
6. **Live with the finish.** Celebrate or humiliate, collect the purse or pay for a loss, and see who gained ground. Winning a belt attracts trouble. Defending it gives the next trip through town a different price.

## 2 • One roster everywhere

*Log 35, 51, 59–79, 109–129, 157, 173, 201, 283*

Generate 64 distinct male wrestlers with names, builds, heights, faces, hair, facial hair, gear, stats and one or two styles. Any can be drafted. Anyone can become an ally or enemy. Generate stable names too. The rookie is whoever the player chooses.

**Fights outside the ring (owner rulings, December 23, 2026).** Brawls and street fights have no pins and no referee: they end by knockout or by a man giving up. Only wrestling venues have referees; elsewhere the people in charge are present instead (police in the jail, bank staff, shop staff). A pinned man can press any button to struggle for a small extra chance, smaller the more tired he is. You leave a place by walking through its door, and come out in front of that building.

**Women (owner ruling, December 23, 2026).** No man ever fights a woman, in either direction. First, women appear outside the fighting: managers, the promoter, referees, fans and shop staff, and nothing can target them. Later, once moves connect properly, a women-only wrestling division.

**December 23 ruling: make your own wrestler.** A new game opens on one random wrestler the player can change, not a list of 64. Randomize or tap a part to change his look, and type his name and stable name. Pick his type from buttons that say what he is strong against and weak to. The type picked is the style he fights with. The other wrestlers are still random.

**December 23 ruling: conversations.** Whoever is talking is shown large, face first, and speaks a short line. Answers are buttons under it.

**Proposed implementation.** Save a world seed, stable wrestler IDs and each accepted reroll. Detect lookalikes by silhouette and face as well as exact duplicates. Compare all 64 together at gameplay scale. A boot color difference cannot rescue eight identical gray-bearded heavyweights.

**Persistence rule.** Draft, city, jail, rankings, ringside and combat refer to the same person. Keep appearance, style, stable, injuries, loyalties, promises, inventory, sentence and titles through save and continue. A jailed wrestler cannot also be wandering the bank.

## 3 • Stable life and a moving league

*Log 35, 51, 129, 137, 157, 173, 213, 263*

- Everyone roams. A meeting can turn into an offer based on cash, a real item, an impressive performance or a promise of revenge. Show the terms. An unavailable gift fails without changing membership or inventory. A successful gift consumes the item once.
- A revenge pact needs a named target and a visible condition for fulfillment or failure. Breaking the promise triggers betrayal. **The rule is the promise itself (December 23):** do exactly what you said, within the number of matches shown when you agreed (3 or 4 today). Only a win that does the thing promised counts, so revenge means beating that man. Run out of matches and he turns on you. If it becomes impossible through no fault of yours, it is called off.
- Choosing partners and winning together build loyalty. Shared wins unlock special moves for that pair. A neglected partner can double-cross the leader and challenge for other members. Show who is at stake before the match and update both rosters afterward.
- Stablemates follow, pick up weapons, defend each other and join attacks. They can also fight each other. Let the player take a side, separate them or smooth things over. Show who benefited, who resents the choice and how conduct affected reputation.
- Rival stables fight independently. Their results change rankings even when the player sits out. Rankings reveal every stable, roster, manager and the manager’s exact benefit and drawback. Use the news feed to explain changes.
- The whole stable travels to the show. Only booked entrants compete legally. A rival run-in or illegal double-team is an incident with consequences. It cannot silently change the advertised format.

## 4 • Dojo and preparation

*Log 7, 35, 105, 137*

| Activity | Player skill | Consequence |
|---|---|---|
| Heavy bag | Alternate left and right punches against a timed quota. Stop to recover oxygen. Increase the target each level. | Improve striking. Compare helpers by their bag coaching score. |
| Squat rack | Time descent, bottom and drive through a whole rep. | A dropped bar risks a neck penalty carried into matches. A spotter’s rating matters. A recovery item can clear it. |
| Signature hold | Time the execution during a turn and spend stamina. | Resolve the wrestling move independently of either gym drill. |

Give every stablemate a visible score for helping with each drill. Show what the selected helper changes before starting. Exact bonuses remain tunable. Gemini described a three-lane squat track and a Physio Kit. Check that the cues correspond to the lift and the kit actually clears the penalty.

Spend earnings in the Closet on popularity-boosting gear, shared colors, outfits and themes. Managers specialize in training, cheating, popularity or income. Each carries a drawback of comparable importance. Surface the trade before hiring and in Rankings afterward.

## 5 • The bell and the finish

*Log 1–31, 35, 43, 83, 91, 157, 233, 255–275, 291*

Draw varied bookings as the stable grows. Preview opponents, sides, fees, stipulation, legality of weapons and win condition. Disable unaffordable entries and show the shortfall.

**December 22 ruling.** Lock the starting sides. A 2v1 stays a 2v1. A 2v2 cannot turn into a tag rotation when somebody tires. Remove automatic and voluntary substitutions from these bouts. Preserve singles, tag-team and trios title divisions as booking categories. A separate playable substitution mode would need a new decision.

**Turn flow.** Pick an eligible wrestler, target and action. Resolve style, stamina, damage, status and any legal response. Display the outcome beside the action. Guarding and taunting recover stamina in Gemini’s described version. Random injuries can lock specific moves. Explain the cause, duration and recovery path. Preserve a usable action after injury.

**No rounds (December 23 ruling).** A wrestling match has no rounds, so the game never shows or mentions them. The two sides alternate turns until somebody wins. In a tag match each man takes two turns before he tags out. A wrestler who is out of stamina gets a second wind once both sides have had a go.

**Pin drama.** Worn-down opponents struggle to kick out. Fresh teammates can interrupt a count. Distinguish kick-out, save and completed fall on screen. A save costs the helper effort.

**December 22 rulings: play by real pro wrestling rules.**

- **Zero health is not a loss.** The wrestler goes down and must still be pinned, made to tap or thrown out. He rarely kicks out. If nobody finishes him in two enemy turns, he gets up with a little health.
- **Submissions win matches.** Any hold can make a worn-down wrestler tap, on either side. Everyone knows at least one basic hold.
- **One fall wins a team match.** Elimination is its own booking, labeled before the bell.
- **Gauntlet eliminations are over the top rope only.** Rivals can throw the player out too.
- **Dirty Heels cheat and can be caught.** A caught cheater is disqualified, or removed if it is an elimination match. Clean rivals never cheat.
- **A cage match is won by pin, tap-out or escape.** Escaping takes two climbs, and the other wrestler can pull the climber down.
- **Every wrestler can run the ropes and dive off the top.** A fresh rival can dodge, which hurts the attacker. A man who is down cannot dodge.

**December 23 rulings: moves.**

- **No mini-games in a match.** Picking the right move for the situation, plus stamina and damage, decides whether it lands.
- **One menu with everything he can do.** It changes with whether the rival is standing, down, turned around or on the top rope. A locked move says what is missing.
- **Every move has a price and conditions.** The price is stamina, plus momentum for big moves. A move can need the rival in a certain position or worn down to a certain health. Rivals pay the same prices and obey the same conditions.
- **The whole ring is always in view.** The camera pushes in for a move, then pulls back.
- **Show the finish.** A referee counts, disqualifies and raises the winner's arm before any results card.
- **Tag partners wait on the apron,** outside the ropes, in every ring match with teams. Cages, street fights and the Gauntlet have everyone inside.
- **Weapons are held in the hand** and have their own swings.
- **Tags are shown.** Partners slap hands on the way in and out. A beaten man's partner cannot come in for free.
- **Drinks come from a manager.** A hired manager stands on the apron, hands the drink over, and the wrestler is seen drinking it. No manager, no drink.
- **The Battle Royal is back,** with everyone in the ring at once. The Gauntlet stays as its own event.
- **Five stars should be rare.** Every match shows its rating.
- **Everything selectable has its own clear animation.** Show, don't tell.
- **Moves are data.** Every move's animation, price and conditions can be changed in the move editor.

*How it works now (proposals):*

- Hits, takedowns and playing to the crowd earn momentum. Everyone regains some stamina each turn.
- A manager helps from the apron only in ring matches. A rival manager helps his man once a match.
- Battle Royal: 10 men. Spare men fight each other, and can help with or break up a throw-out.
- Each man still gets his own turn: he steps in, and his partner steps out. Only men in the ring can be hit. A man who is down stays in until he gets up. Partners can still break up a pin or help with a double team.
- Diving takes two turns: climb, then jump. A man on the turnbuckle can be shoved off or superplexed.
- A man who is put down or turned around may lose one turn, never two in a row.
- Repeating a recent move makes it less likely to land.
- Bigger moves may take more health, up to 38% in one hit. The style chart's biggest multipliers are capped here too.
- Holds cannot make a man tap until he is below 42% health, unless he is already beaten.
- Rivals start about even with the player and gain damage, health and better choices with every win, up to a limit.
- **Rope breaks can save a pinned or trapped wrestler,** more often with stamina left. None in hardcore, cage or area matches, which also have no disqualifications.
- **No countouts yet.** Fighting outside the ring would be its own project.

**Titles never change hands on a disqualification (December 23 ruling).** The champion keeps the belt.

| Booking | Distinct rule |
|---|---|
| Singles, teams, trios, handicap | Fixed sides, including unequal numbers. First fall wins. Reward established pairs with earned team moves. |
| Survivor-style elimination | Each fall removes a competitor. Keep remaining sides visible until one side is out. |
| Gauntlet | Random event with 20 random wrestlers entering one at a time. Replace Pin with Throw Out the Ring, the only way to eliminate anyone. Last remaining wrestler wins. |
| Battle Royal | 10 men in the ring together. Out only when thrown over the top rope. Last man standing wins. If you are thrown out, the others fight on until one is left, and you watch (owner, December 24). |
| Steel cage | Win by pin, tap-out or escape. Cage-specific attacks can draw blood and injure attacker or opponent. |
| Hardcore | Allow weapons under the posted rules. Other cards expose illegal use to disqualification. |

After any match or battle win, offer a celebration or humiliation. Randomize the actual scene in light of the winner’s morality. An overworld win separately permits Rob or Spare. Losing costs money and may cost members.

## 6 • Twelve wrestling styles

*Log 307–315 • Selected interactions from Josh’s chart*

Assign styles at launch. Show expected effectiveness when selecting a move and explain the result afterward. Dirty Heel is a combat style. Any style can develop a moral history.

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

**Required dual-style tests.** Strong style deals 4× to Powerhouse/Submission. Supernatural/Giant ignores Strong style and Jobber but is weak to Dirty heel, Powerhouse, Brawler and Supernatural. Dirty heel/High flyer ignores Technician and Brawler. Multiply both defensive modifiers, with immunity taking precedence. The examples constrain the chart without specifying every cell. Resolve ambiguous flavor text such as a giant resisting holds before filling the remaining matrix.

## 7 • Reputation, money and belts

*Log 35, 83, 137, 157, 275, 291, 299*

Every wrestler starts neutral. Track Face and Heel independently. Keep popularity, rule-breaking skill and loyalty distinct. A beloved cheat can remain beloved while accumulating Heel points. An honorable villain can build Face without erasing his past.

- Offer two randomized goals together, one Face and one Heel. Show conduct effects and permanent rewards such as stable capacity, salary multiplier or stat increases. Enforce upgraded capacity everywhere, including jailbreak recruitment.
- Cheating can win a match or injure an opponent. A successful skill challenge improves future cheating. Getting caught risks a DQ. Repeated dirty play hurts popularity and purses. Clean play has a financial upside.
- Earn title opportunities through popularity or a promoter bribe. Reward both exciting action relative to turns and decisive victories. Show which route unlocked the shot. A high ranking alone has no specified automatic entitlement.
- Champions visibly wear physical belts, defend them across venues, earn more and attract more attacks. Paid protection reduces that exposure. Track belt ownership through a title change and reload.

## 8 • The city fights back

*Log 157, 165, 209, 263, 319*

Punch, kick, pick up or wield a weapon in the overworld. A robbery requires a fight and victory, then an explicit choice. Robbing hurts popularity and builds a villainous reputation. Found weapons are single-use. Buy hardcore gear such as steel chairs. Signature weapons have brutality, shock value and remaining durability. Companions can carry and use them too.

| Room | Purpose and local challenge |
|---|---|
| Dojo | Train, recruit and avoid roaming opponents. |
| Arena | Walk through a physical venue and enter booked matches. |
| Streets | Fans challenge wrestling’s credibility. Win a quick fight for reputation or suffer public humiliation. |
| Jail | Cellmate relationships, riots, bail and escape. Proposed local bout: beat a guard’s chosen opponent for early release. |
| Bank | A distinct challenge is required. Proposed: protect a purse through a timed handicap fight. |
| Grocery store | A distinct challenge is required. Proposed: a one-use prop fight with a new object each turn. |

**Arrest sequence.** Explain the arrest, sentence and bail in a popup. Confine the wrestler to a cell with an interactive cellmate who can become a friend or enemy. Track a sentence on each wrestler in Fibonacci minutes starting at 3, 5, 8, 13, 21. The log leaves escalation and offline time unspecified. Earned Face buffs shorten future terms. Keep bail available throughout.

Visit and bail out potential recruits. Free stablemates can start a riot to rescue someone without paying. Escaping draws multiple wrestler cops who notice and pursue the escapee. They can offer a bribe, a match win or an attack on another inmate as terms for early release. Make the moral price visible before accepting.

## 9 • Art, motion and phone play

*Log 19, 59, 109–129, 157, 181, 201, 225–237, 283, 337–357, 369*

Use 16-bit human silhouettes, expressive uncluttered faces, readable limbs and synth-rock boss themes. Test the shortest and tallest bodies against one ring. The top rope falls between navel and head. Apron wrestlers stand behind ropes. Everyone can face either direction. Walking moves arms and legs. Attacker and defender react to contact.

For a suplex, show grip, planted feet, lift, rotation together, impact and release. Check both directions and mismatched heights. Reject loops, sliding underneath an opponent and pins that hide both bodies behind the command panel.

Design for portrait, landscape and desktop. Reserve space for the ring before placing controls. Use thin readable numerals and rank symbols. Keep Matches and Menu reachable. Offer tap movement, directional controls and contextual actions alongside keyboard input. Every hover detail needs a tap equivalent. Pause encounters while a menu or exit is active. Never let an NPC steal a pending selection.

## 10 • What to verify in the export

**Observed once** • Carlos recruited Rocco on a revenge pact and pinned both Solar Vipers. The five-star win paid $185 and 120 XP, leveled both wrestlers to 2 and unlocked a singles shot. Continue restored the run. These numbers are a reproduction reference, not balance targets. The tester did not exercise losses, other locations, shopping, manager effects, title matches or mobile.

**Gaps in Gemini’s recaps** • The following checks target details omitted or only partly acknowledged. Absence from a recap cannot establish absence from code.

| Log | Test | Passing evidence |
|---|---|---|
| 35, 129 | Spend time training while rivals fight. | Named rivals move in the standings. Meet those same people later. |
| 35, 51 | Switch spotters, then win repeatedly with one pair. | Different drill bonuses and a pair-specific move that unrelated partners lack. |
| 51, 129 | Fulfill a pact in one save and break it in another. | The second run produces a betrayal with actual roster stakes. |
| 157, 263 | Follow armed companions and intervene in an internal dispute. | They act independently. Taking sides and reconciling produce different lasting consequences. |
| 157 | Accept challenges in four city locations. | Each changes how the fight plays. A different backdrop alone fails. |
| 263, 275 | Compare a found chair and a signature weapon, then finish a fight. | One disappears after use, the other tracks wear. The post-win scene reflects morality. |
| 299 | Play a popular cheat and an honorable heel. | Both values can rise independently on player and NPC records after reload. |
| 319 | Offer an absent item, then serve or escape a sentence. | No free recruit. A cellmate remembers interactions and guards offer distinct terms. |
| 35, 83, 291 | Earn and buy separate title shots, then lose a belt. | Both routes explain eligibility. Champion benefits and risks follow the new holder. |

### Retest all nine reported fixes

1. Open Streets while a wrestler approaches. The selected exit works once with no forced dialogue.
2. Pin the largest opponent in portrait. Both bodies and the count remain visible.
3. Check the longest hint, banners and top buttons at narrow width. Nothing clips.
4. Create a wrestler: randomize, change a part, type both names, pick a type. All of it survives a reload.
5. Compare starting HP in the Dojo and opening bout. Explain any difference.
6. Repeat early encounters. Compare with the reported 137 → 59 and 157 → 46 HP drops. Record whether the player can act before a disabling injury.
7. Exhaust two wrestlers on one exchange. Show who gets a second wind.
8. With $110, try a $265 card. Block entry and preserve cash.
9. Flee a roaming clash. Return control without immediately reopening the encounter.

**First milestone recommendation** • Run the Carlos and Rocco scenario through betrayal, a changed ranking and a rematch on a phone. That one story tests the roster, relationships, combat, city, save data and interface together.

## 11 • V11 build check

*December 22, 2026. Based on code review, rule tests and a short browser run. Not a full playtest.*

**To fix before playtesting**

| Section | Finding | How it was checked |
|---|---|---|
| 9 | In phone portrait (390×844), both wrestlers stand off-screen. Landscape and desktop show them. | Seen in browser |
| 3, 8 | Losing a jailbreak riot as a promise expires can jail the betrayer. The forced grudge match then has no opponent and its popup has no exit. | Empty match reproduced; popup read in code |
| 3 | Promises can become impossible but still count down to betrayal, such as after recruiting your own revenge target. | Reproduced |
| 6 | Strong style against Powerhouse/Submission deals 2×, not 4×. | Reproduced |
| 6 | Technician against Dirty heel/High flyer deals 0.5×, not 0×. | Reproduced |
| 6 | Brawler against Supernatural/Giant deals 1×. The style should be weak to it. | Reproduced |
| 9 | Faces are hard to read: tiny eyes and mouths, hidden brows, harsh shading, beards covering the mouth. | Seen in browser |

**Smaller findings**

- Title defenses always book the first eligible stable.
- Ambushes do not check whether the attacker is in jail.

**Confirmed by rule tests** • Revenge needs the named opponent. A broken pact triggers betrayal. Jailed and duplicate opponents are declined at booking. Pin saves build chemistry for the right pair. Used weapons stay gone after a reload.

The Carlos and Rocco scenario and most of the section 10 checks still need a real playthrough.

## 12 • After V11

*December 22, 2026. Based on rule tests and scripted browser matches. Not a full playtest.*

The seven items to fix in section 11, plus title challengers and jailed ambushers, are fixed. Wrestlers
are now assembled from painted parts, any one of which can be changed or randomized. Strikes,
suplexes, slams, drivers, holds and pins each have their own animation.

**Still missing from this design**

- Injuries are not saved after a match, and saved injuries are ignored at the bell.
- Unaffordable matches do not show how much cash is short.
- Cops do not chase you after a jailbreak.
- Nothing stops two wrestlers from looking alike.

## 13 • Owner rulings, December 25, 2026

**Outside the ring.** Fights can leave the ring, onto a separate ringside screen. The count-out depends on
the venue and match stipulation, as WWE and New Japan differ; hardcore shows have none. Stadium counts 10,
indie hall 20, warehouse none (proposed mapping; stipulations may override).

**Managers** behave like wrestling managers: distract the referee, cheat for their man or let him cheat,
pep talk and inspire him, and slip him foreign objects such as brass knuckles. The current item hand-overs
are not liked. They move on the apron, cheer their wrestler, and heckle the opponent and the referee.

**Run-ins** open a dialogue explaining why they are happening. Some are in your favor: stables courting or
recruiting you, and your opponent's enemies.

**Civilians.** The "protect the business" angle stays, but loudmouth fans are not wrestlers: they are never
pinned and never in a match. Replace the fight with something impressive, such as arm wrestling or taking a
punch, with a choice to be mean or nice. The design is still open.

**Fighting on the map** needs rethinking: you should not lose a match to a man and then knock him out on the
street and rob him. Weapon use is part of the same rethink. The design is still open.

**The jail** has no map fights. The guards can be talked to, and people in general need non-combat actions.
The options are still open.

**Winning without a referee** gets real fanfare that says why and how you won.

**Menus** are art and character driven: you see who you are dealing with.

**Moves and props** that look wrong get custom painted sprites and animations, not code nudges. This covers
the DDT, the protein shake in the hand, and standing on the apron with both feet.

**Smaller rulings.** Every wrestler has a top rope splash. Running the ropes reaches the ropes. Men are sized
to the doors. A carried weapon shows in the hand. No chair at the jail desk. Nobody is named "The Devil".


**Idle animation.** Every character breathes and shifts while standing: wrestlers, managers, the referee,
officers and townspeople. Painted frames, not code.

## 15 • Owner rulings, December 26, 2026 (playing)

- **Standing by:** a man moves by how spent he is: fresh, he shifts his weight now and then; tiring, he breathes every
  few seconds; spent, he heaves. Never dead still, never heaving while fresh.
- **Fighting on the floor:** a man thrown out can fight back there. Moves work on the floor, and he can pick up what is
  at ringside: a chair, the ring bell, a table.
- **Weapons on the floor, normal matches:** legal only if the referee misses it. He may see it and disqualify, as with
  other cheating; a manager distracting him lowers the chance. Hardcore and street shows: always legal.
- **Throw-outs** go over the top rope for real, and getting back in is shown (#213).


**A story with rails (owner ruling, December 26, playing).** "The game is fun just randomly doing GTA-like stuff, but
there are no rails and we need some kind of story guide." Nothing starts until the player chooses a manager, and the
manager he picks decides the storyline. Each manager's story gives the next goal and points the way. Open questions are
in #223: what each manager's story is, whether he can be changed later, and what stays open while a story runs.

**Rival AI and the player's man (owner, December 26).** Only rivals give up on their own in a brawl. The player decides
for his own man (Run away). Nobody fights in the bank or the jail; a supermarket brawl is fought with food, and a floor
covered in food makes men slip.

## 14 • Decision round, December 25, 2026

- **Street fights with wrestlers:** a grudge only, never loot. It builds a feud that pays off in a booked match;
  cops may come.
- **Loudmouth fans:** all four contests exist: arm wrestling, taking his best punch, a feat of strength, and
  talking him down, mean or nice.
- **Jail guards:** talk (gossip), bribe, sign an autograph, or mouth off.
- **Ringside items:** managers hand over no drinks or medical items. They do manager things.
- **Referee distraction:** the manager picks his own moment, more often if he is a shady one.
- **Count-outs:** stadium 10, indie hall 20, warehouse none; a match stipulation may override.
- **Titles never change hands on a count-out.** The champion keeps the belt; the win itself counts.
- **Top rope:** a downed man sometimes gets up or rolls away while you climb, more likely the fresher he is.
- **Friendly run-ins:** afterwards the stable makes its pitch, and turning them down risks making an enemy.
- **Run-ins** happen only with a reason: a feud, a betrayal or a courtship.
- **Non-combat actions** also with shop workers, your stablemates, rival wrestlers and your manager.
- **Build order:** outside the ring first.
- The puppet-posing experiment is deleted.

**Moves are Astra's (owner, December 25).** Every move plays the animation in `src/data/moves/edits.json`, for every
build. Never put a painted or hand-keyed animation over one of them without the owner seeing both side by side and
choosing it.

## 15 • Owner rulings, December 26, 2026

- **Painted two-man moves replace the keyframe animations** ("All the moves now. New paintings only."). This
  supersedes the December 25 ruling that moves are Astra's.
- **Be ambitious.** The game is not done; plan beyond the work already listed. Agents work as in `docs/duet.md`.

**Holds stay locked (owner, December 26).** A submission does not end the moment it is applied. It stays on. On his
turn the man in it can reverse it, break free, reach the ropes or tap; wrung dry, he passes out. On the holder's
turn he can keep wrenching it, switch to another hold, or let go.

**A jailed rival (owner, December 26).** A promise to beat a jailed man still counts down. The player bails him out or
breaks him out so he can be beaten up (#97).

**Best wins, not newest (owner, December 26).** A new painting or animation replaces an older one only when it looks
better in the game. This overrides "new paintings only" above.
