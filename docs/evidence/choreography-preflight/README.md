# Choreography preflight: what it finds on the shipped moves

Advisory receipt for `pnpm move:preflight`. Not a gate. Tolerances are the existing ones, unchanged.

Run: all 52 posed moves, `hit` outcome, Kojiro attacking Tane, 5 Hz (`move:preflight moves/<id>.json --outcome hit --hz 5`).
Result: **0 of 52 moves are free of failures.** Fewest: iron_spinebuster 4, forearm_to_the_back 7, keystone_ankle_lock 8, quick_jabs 8.

## Repeated failure reasons (moves affected, median reading)

| Check             | Reason (existing API's own wording)                                              | Moves                        | Median reading                                        |
| ----------------- | -------------------------------------------------------------------------------- | ---------------------------- | ----------------------------------------------------- |
| floor, defender   | visible mesh below the mat, limit 0.03 m                                         | 41                           | 0.085 m (max 0.19)                                    |
| floor, attacker   | same                                                                             | 37                           | 0.087 m (max 0.26)                                    |
| contact, attacker | nearest skin vertices farther than 0.07 m at the declared contact                | 21                           | 0.152 m (max 0.44)                                    |
| guard, attacker   | elbow forward / up / spread outside the approved neutral guard at a standing end | 24 to 32 each                | spread 1.46 to 1.54 vs about 1.2 half shoulder widths |
| hinge, elbows     | reversed bend                                                                    | 11 to 21 per elbow and actor | 85 to 135 degrees                                     |
| hinge, knees      | reversed bend                                                                    | 6 to 9                       | 59 degrees                                            |
| ending            | support region above the mat at the end                                          | 6                            | not a balance proof                                   |
| reach             | two-bone outer clamp                                                             | 3                            |                                                       |

Floor failures concentrate on `start` and `impact` frames. The elbow hinge failures are large and common, so they are worth a separate look at whether authored elbow hints or the hinge reading is at fault before anyone edits moves. This receipt does not decide that.

## Control

`tests/fixtures/preflight/preflight_control_spinebuster.json` is `moves/iron_spinebuster.json` with only the attacker's finish elbow hints changed (left/right `{forward 0.227, up -0.91, right ±0.25}`). It is a draft fixture outside `moves/`. Result on Kojiro→Tane, Tane→Kojiro and Lazaro→Tane: 0 fail, exit 0. The shipped original fails only the neutral guard at `finish`. Unknown coverage remains (same-body overlap, ring, straight-limb hinge), so "no failures" is not proof of a good move.

The speed ("step") rule of the ground check is off: it is a fixture budget with no ruled human limit and flags every fast move. Gap, penetration and drift on declared planted feet stay on.

The receipt table above predates resting support, which adds a `support` failure for a downed wrestler floating or sinking at the finish; re-run the command to refresh the counts.

Pictures were skeleton-only views kept out of git. They do not show mesh penetration.
