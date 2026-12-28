# Playtest scripts

They open the built game in headless Chrome, play it, and save pictures in `shots/` (not committed).
Run `pnpm build` first. Needs Google Chrome and a network connection. Set `GPU=1` for full speed, and
run at most three at once. `<size>` is `port` (390x844), `land` (844x390) or `desk` (1280x800).

| Script | What it does |
|---|---|
| `bout.mjs fast\|shots <size> singles,trios,elimination,steel_cage,...` | A bot plays whole matches; `fast` prints results, `shots` saves pictures |
| `acts.mjs <size> <mode\|street\|market> move:body_slam,taunt,...` | Performs chosen actions and films them; a move the wrestler lacks is given to him, and `move:camel_clutch/down` floors the foe first. `MGR=<id>` hires a manager |
| `session.mjs <log>` | Serves the game on port 8000 for the owner to play, rebuilding on each load, and writes what happens (screens, rooms, money, every turn's health and stamina, menus, choices, commentary, errors) to `<log>` |
| `film.mjs <move_id>...` | Filmstrips of moves from their data alone, without playing a match |
| `contact.mjs [move_id...]` | Lists frames where men miss each other, float or sink. Jumps, dives and the top rope show as floating |
| `sheet.mjs <prefix> [move_id...]` | Seven frames a move, eight moves a picture; every move if none is named |
| `royal.mjs <size> royal <n>`, `royalend.mjs <size> royal win\|lose` | Battle royal turns, and its ending |
| `map.mjs <size> x` | City map; reports room buttons that are cut off |
| `rooms.mjs <size> x` | Every map room |
| `squat.mjs <size> x`, `bag.mjs <size> spot\|solo` | Training |
| `promises.mjs` | The stable card with two promises and the jail notes, at three sizes: every red note shows whole, not covered |
| `betrayal.mjs` | The talk screen of a man walking out on the stable, at three sizes: fails if it does not open by itself or the answer button cannot be reached |
| `bagsave.mjs` | A heavy bag set with a spotter and no punches, upright and sideways: fails if there is no save to use or the save never comes |
| `mapitem.mjs` | Hurts the captain and checks the map's drink or salts button at three sizes: shows whole, not covered, heals |
| `clipping.mjs` | Title, every room and a match on two upright phones: fails if any text is cut off or past a screen edge |
| `edges.mjs` | Tag, trios and elimination matches at phone sizes: fails if any man, apron partners included, is past a screen edge |
| `corners.mjs` | A rival manager's four tricks in a match, upright and sideways, then both managers at a cage match: each trick happens and no pose goes off screen |
| `jumps.mjs` | A battle royal watched frame by frame, upright and sideways: nobody is moved in one go |
| `pyro.mjs` | Turnbuckle pyro at the start and end of a match won by a pin and by a tap: fails if a fountain does not fire or none of its sparks is on screen (port and land) |
| `retests.mjs` | Old fix checks on an upright phone: street exit with a man coming, a made wrestler after reload, dojo and bout health, a card he cannot pay for, walking away, a pin |
| `manhunt.mjs` | The cops after a jailbreak: fails if they do not appear, a run to the gym does not shake them, or standing still does not get you arrested |
| `career.mjs` | At 390x844: new game, new wrestler, one match, back to the map. Fails on a page error or an off-screen button. CI runs it on every pull request |
| `book.mjs <size> crew\|solo`, `create.mjs <size>` | Booking and new-game screens |
| `sheet.py <out.png> <width> <columns> <shot names>` | Joins pictures into one (needs Pillow) |

Recruiting from a script needs `gameState.data.cash = 9999` first.
