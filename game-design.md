# Suplex Saga
## Game design document • December 22, 2026

**Pitch** • Draft one of 64 wrestlers and try to hold a stable together long enough to win a championship. The guy who spots you at the squat rack might save you in a street fight, walk out over a broken promise, then show up across the ring wearing your belt.

**Design basis** • Josh’s Pillowfort log. Line numbers refer to the original pasted Markdown. The latest explicit requests govern. The sections below describe intended play. Gemini’s completion messages are claims. The playtest records one run before the final reported fixes. Sections 1–10 were written without inspecting the source or a build. Section 11 records what a later check of V11 found.

### The match that tells us whether the game works

The tester drafted Carlos Graves, promised Rocco Blaze revenge and beat Solar Vipers. Continue from that save. Who did Carlos promise to go after? Can he find that wrestler in the city? If Carlos keeps taking lucrative matches instead, can Rocco turn on him and take another member along? Can Carlos see the fallout in the rankings and meet Rocco again as an opponent?

Only the draft, pact and victory were observed. Everything after that is a proposed acceptance test. It connects the parts of the game most easily lost when building one menu at a time.

## 1 • A career in six decisions

1. **Draft.** Pick someone you recognize at a glance. Learn his strengths and see who could shut him down.
2. **Recruit.** Decide what a new partner is worth. Money is easy to price. A revenge promise might put you on a collision course with the champ.
3. **Prepare.** Choose a spotter, train, dress the team and weigh the manager’s downside. Leave enough cash for entry fees or bail.
4. **Travel.** Move through a city where other stables keep fighting. Decide whether to intervene, run or risk an injury before the bell.
5. **Wrestle.** Read the announced lineup and rules. Spend stamina to gain an advantage, save enough to break a pin and decide whether cheating is worth the risk.
6. **Live with the finish.** Celebrate or humiliate, collect the purse or pay for a loss, and see who gained ground. Winning a belt attracts trouble. Defending it gives the next trip through town a different price.

## 2 • One roster everywhere

*Log 35, 51, 59–79, 109–129, 157, 173, 201, 283*

Generate 64 distinct male wrestlers with names, builds, heights, faces, hair, facial hair, gear, stats and one or two styles. Any can be drafted. Anyone can become an ally or enemy. Generate stable names too. The rookie is whoever the player chooses.

**Draft controls.** Keep the focused wrestler visible while scrolling. Hide metadata until focus, hover or tap. Keep badges off faces. Show a separate “Draft Carlos Graves” action. A part tap rerolls that feature only. A whole-wrestler shuffle can change attributes and appearance. Explain the scope before changing names or the full roster. No freeform editing. Later part rerolls refine the earlier shuffle-only request.

**Proposed implementation.** Save a world seed, stable wrestler IDs and each accepted reroll. Detect lookalikes by silhouette and face as well as exact duplicates. Compare all 64 together at gameplay scale. A boot color difference cannot rescue eight identical gray-bearded heavyweights.

**Persistence rule.** Draft, city, jail, rankings, ringside and combat refer to the same person. Keep appearance, style, stable, injuries, loyalties, promises, inventory, sentence and titles through save and continue. A jailed wrestler cannot also be wandering the bank.

## 3 • Stable life and a moving league

*Log 35, 51, 129, 137, 157, 173, 213, 263*

- Everyone roams. A meeting can turn into an offer based on cash, a real item, an impressive performance or a promise of revenge. Show the terms. An unavailable gift fails without changing membership or inventory. A successful gift consumes the item once.
- A revenge pact needs a named target and a visible condition for fulfillment or failure. Breaking the promise triggers betrayal. The deadline and qualifying victories are open design choices.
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

**Turn flow.** Pick an eligible wrestler, target and action. Resolve style, stamina, timing, damage, status and any legal response. Display the outcome beside the action. Guarding and taunting recover stamina in Gemini’s described version. Random injuries can lock specific moves. Explain the cause, duration and recovery path. Preserve a usable action after injury.

**Round boundary.** The original trigger is stamina exhaustion. Proposed rule for larger lineups: the first active wrestler to drop from positive stamina to zero ends the round after the current action and its responses. Advance once, announce who tired and restore enough stamina to act. Show turns separately. Recovery amount remains open.

**Pin drama.** Worn-down opponents struggle to kick out. Fresh teammates can interrupt a count. Distinguish kick-out, save and completed fall on screen. A save costs the helper effort.

**December 22 rulings: play by real pro wrestling rules.**

- **Zero health is not a loss.** The wrestler goes down and must still be pinned, made to tap or thrown out. He rarely kicks out. If nobody finishes him in two enemy turns, he gets up with a little health.
- **Submissions win matches.** Any hold can make a worn-down wrestler tap, on either side. Everyone knows at least one basic hold.
- **One fall wins a team match.** Elimination is its own booking, labeled before the bell.
- **Gauntlet eliminations are over the top rope only.** Rivals can throw the player out too.
- **Dirty Heels cheat and can be caught.** A caught cheater is disqualified, or removed if it is an elimination match. Clean rivals never cheat.
- **A cage match is won by pin, tap-out or escape.** Escaping takes two climbs, and the other wrestler can pull the climber down.
- **Every wrestler can run the ropes and dive off the top.** Running moves are fast and cheap; dives hit hardest. A fresh rival can dodge, which hurts the attacker. A man who is down cannot dodge.
- **Repeating a move gets it reversed** (proposal). A rival remembers your last three moves. Each repeat raises the chance he turns it around and hurts you; a tired or hurt man is slower to react, and a man who is down cannot reverse. Rivals can be reversed the same way.
- **Strikes vary by style** (proposal). Each free strike is the next one in that style's list, such as a chop, headbutt or uppercut.
- **The timing target moves** (proposal). It lands somewhere new each time and narrows a little as you win.
- **No single slam or strike takes more than about a quarter of a wrestler's health** (proposal). Running attacks can take up to 30% and top rope dives up to 40%, because they can miss. The style chart is unchanged, but its biggest multipliers are capped here so a match lasts several exchanges.
- **Rivals get tougher as the player wins** (proposal): more health and damage up to a limit, and better timing and choices.
- **Rope breaks can save a pinned or trapped wrestler,** more often with stamina left. None in hardcore, cage or area matches, which also have no disqualifications.
- **No countouts yet.** Fighting outside the ring would be its own project.

*Builder's choice, not yet ruled on:* titles do not change hands on a disqualification.

| Booking | Distinct rule |
|---|---|
| Singles, teams, trios, handicap | Fixed sides, including unequal numbers. First fall wins. Reward established pairs with earned team moves. |
| Survivor-style elimination | Each fall removes a competitor. Keep remaining sides visible until one side is out. |
| Gauntlet | Random event with 20 random wrestlers entering one at a time. Replace Pin with Throw Out the Ring, the only way to eliminate anyone. Last remaining wrestler wins. |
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
| Grocery store | A distinct challenge is required. Proposed: a one-use prop fight with a new object each round. |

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
4. Focus, shuffle and draft. Identity changes are explained and confirmation names the wrestler.
5. Compare starting HP in the Dojo and opening bout. Explain any difference.
6. Repeat early encounters. Compare with the reported 137 → 59 and 157 → 46 HP drops. Record whether the player can act before a disabling injury.
7. Exhaust two wrestlers on one exchange. Show one understandable round transition.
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
- Rounds end after everyone acts. Section 5 proposes ending them on exhaustion. This is still an open decision.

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
