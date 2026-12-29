# How Suplex Saga played in 2D

The last 2D build is `v0.106.2`. This is the behaviour the game has to keep: the owner's rule of December 28 is
"same gameplay and engine", with 3D men and 3D moves. `game-design.md` holds the rulings; this file says what was
actually on screen and where the code for it is (`src/scenes/`).

The rules below still run today. What the 3D release broke is the **picture**: its layer is drawn over the whole
game canvas, so anything drawn on that canvas is hidden.

## A match, start to finish

1. A card names the booking, its format and how it is won. It waits for **Ring the bell** (or 3.2 seconds).
2. Turnbuckle pyro, the bell, the crowd. Both men stand on the mat; the referee stands between them at the back;
   each side's manager is on the apron; tag partners wait on the apron outside the ropes.
3. Turns are ordered by speed. Sides alternate. There are no rounds.
4. The whole ring is always in view. The camera pushes in for a move and pulls back. The near ropes fade while it
   plays and pass in front of the men; side ropes bow when a man hits them.
5. Every beat is named in the message box and shown in the ring: floating damage, `TAG!`, `1!`, `2!`, `KICKOUT!`,
   speech balloons over the man talking.
6. The finish is acted: the count, the tap or the throw, then the referee raises the winner's arm (`WINNER!`),
   pyro, then the winner celebrates or humiliates, then the result card with a star rating.

## A turn

- One menu of everything he can do **now**. It changes with the rival standing, down, turned, on the top rope,
  climbing, or outside. Locked entries show why; irrelevant ones are left out. (`battle/menu.ts`)
- Every move costs stamina (big ones also momentum). Rivals pay the same. No timing games.
- He walks up to the other man before a move; he does not slide. Afterwards both walk back to their spots.
- A miss is shown: throws and holds are reversed, swings and jumps are dodged, a missed dive crashes him, a big
  missed strike can leave him facing the wrong way.
- A man who is down or turned may lose a turn, never two in a row.
- A spent man gets a second wind once both sides have gone.

Choices: the man's moves, Catch your breath, Play to the crowd, Climb the turnbuckle / Climb down, Pin, Pin with
feet on the ropes, Low blow, weapons in hand, Throw him out of the ring, team move, double team, Brass knuckles.

## Staying down, pins, holds

- **No health is not a loss.** He drops and lies there (`DOWN!`) and must still be pinned, made to tap or thrown
  out. After two enemy turns he gets up with a little health. (`battle/falls.ts`)
- **Pin** (`battle/pins.ts`): the attacker covers him, the referee crouches beside them and slaps the mat. A fresh
  man kicks out at one, a worn one makes you wait. Your man under a cover: tap anything to struggle. Partners can
  break the count (`PIN SAVE!`), a hand on the ropes breaks it, or the referee catches feet on the ropes.
- **Holds stay locked** across turns (`battle/submissions.ts`, `holdLock.ts`): break free, reverse, reach the
  ropes or tap; the holder wrenches, switches or lets go; a partner can break it up. A tap is slapped out with the
  man still in the hold.
- A roll-up is a pin: the count starts as he is folded.

## Tag matches

- Sides are fixed at the bell. **One man a side is in the ring.** Partners stand on the apron, outside the ropes.
- Each man takes two turns, then the tired man walks to his corner, slaps hands (`TAG!`) and they change places.
  (`battle/turns.ts`: `changeMen`, `tagIn`)
- A man who is down, dazed or on the turnbuckle cannot tag.
- Cages, street fights and the Gauntlet have everyone inside.
- One fall wins. Elimination is its own booking. Established pairs have team moves.

## Outside the ring

- Throw-outs go over the top rope: run to the ropes, heave, he sails over or hangs on (`HE HELD ON!`).
- The view moves to ringside. The referee counts each turn: stadium 10, indie hall 20, warehouse and hardcore
  none.
- On the floor: go out after him, wait for him, get back in (up the apron, through the ropes), dive off the apron
  onto him, shoulder him through the ropes from the apron, grab a ringside chair, reach under the ring.
- A shady manager can kick the other man when both are on the floor. (`battle/ringside.ts`, `apronDive.ts`,
  `apronShoulder.ts`, `climbIn.ts`, `ringsideChair.ts`, `underTheRing.ts`)

## Referee, managers, cheating, run-ins

- The referee follows the action: crouches at a hold, counts a pin, waves off a tap, points when distracted,
  raises the winner's arm, and disqualifies. No referee in street fights.
- Managers cheer, clap, shout, argue. Once in a while on their man's turn: a pep talk (`FIRED UP!`), distracting
  the referee, or slipping him brass knuckles (`PSST!`). (`battle/corner.ts`)
- Weapons are held in the hand and swung. Cheating can be seen: `DISQUALIFIED!`, and no title changes hands.
- One run-in a match at most: a rival stable's man or a friend walks in, says why, lays a man out and leaves.
  Hired security can block it. (`battle/runIn.ts`, `runInRoll.ts`)

## Other bookings

| Booking                | On screen                                                                                          |
| ---------------------- | -------------------------------------------------------------------------------------------------- |
| Steel cage             | Cage around the ring. Climb, hang halfway, go over; drag a climber down; slam or dive off the cage |
| Battle royal           | 10 men, all brawling in pairs while you take your turn; out only over the top; you watch if you go |
| Gauntlet               | 20 enter one at a time; out only over the top                                                      |
| Street and area fights | Painted place, no ring, no referee, no pins; knockout or giving up; you can run away               |
| Supermarket            | Food off the shelves, slipping on the mess, a clerk mopping up                                     |
| Vault heist            | Turn limit before the alarm, then tougher guards                                                   |
| Supernatural men       | Purple mist, a skull on hits, a reaper behind big moves                                            |

## Outside matches

Create one wrestler, pick a manager, walk the city with a thumbstick (dojo, arena, streets, jail, bank, grocery),
talk face to face, punch and kick, pick up weapons, recruit, train (heavy bag, squat rack), dress the team, book
matches. See `game-design.md` sections 1 to 4 and 9.

## What the 3D release does to this (0.107.0 onward)

| 2D                                                             | Now                                                 |
| -------------------------------------------------------------- | --------------------------------------------------- |
| One man a side in the ring, partners on the apron              | **Everyone is drawn inside the ring**               |
| Tag walk and hand slap                                         | Gone                                                |
| Referee, managers, run-in man                                  | Not drawn                                           |
| Ropes in front of the men, rope bounce                         | Flat 3D ring, no give                               |
| Floating damage, counts, `TAG!`, speech balloons               | Hidden                                              |
| Cage, weapons, ringside, floor props, food, pyro, mist, reaper | Hidden                                              |
| Throws over the top, climbing, pin covers, hand tap            | Man moves or lies flat; the act itself is not shown |
| Painted move for each of the 85+ moves                         | Only the moves that exist in 3D                     |
| Painted arena behind the ring                                  | Plain backdrop                                      |
