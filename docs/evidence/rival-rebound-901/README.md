# Rival rope rebound: actual 390×844 phone match

Controlled legitimate resource setup: Haoran Deng and Gareth Pembridge in the first gym, using original roster models. Haoran was at 80 HP (under Spear's 70% gate), Gareth at 10 base momentum (below Spear's 20 cost) and 75 stamina before the normal turn breather. Two visible Catch Your Breath actions advanced the ordinary player/rival turn loop. No forcing of the AI choice, trajectory, damage, actual move rules, or result.

- [Gareth runs](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/rival-rebound-901/rival-running.png): after the normal 7 stamina breather the visible run deducted 10 stamina once, leaving him with 72.
- [Gareth rebounds](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/rival-rebound-901/rival-rebound.png): his floor depth is unchanged, and he is between the physical side ropes facing Haoran. The UI announces +10 for the next attack; his base momentum remains 10.
- On his next turn, the actual AI selected Spear with the pending allowance. The probe stops at ordinary move dispatch; it does not certify Spear's contact or outcome. The decision still requires the regular injury, target, stamina, and momentum checks.
- [Numeric receipt](receipt.json): zero page or HTTP errors. A previous trial with Haoran over 70% correctly did not unlock Spear.

No new authored move, buff stacking, general AI balance change, or simultaneous running choreography. The player already had the same route and cost. Local pnpm check passes 1,427 tests on the proof checkout.
