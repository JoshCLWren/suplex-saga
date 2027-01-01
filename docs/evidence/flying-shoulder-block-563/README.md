# Flying Shoulder Block (#563) evidence

Author: muse, model Muse Spark 1.3 (Meta). Draft only, no merge/deploy.
Shared plumbing untouched; only `moves/flying_shoulder_block.json` and this
evidence folder. Empty Draft authored (rules, name, category and Draft
status unchanged): two running strides with alternating arm swing and
planted feet, step-in, gather crouch, toe-off drive, short diagonal leap
with the right shoulder leading and head tucked to the side, shoulder into
the standing defender's upper chest (impact 0.72 s), defender tips back and
lands flat, attacker lands in a crouch on one foot and one knee with hands
reaching the mat, then rises to a standing guard near the contact point;
ends standing/down. No cover, and distinct from the Spear (horizontal,
shoulder to belly, rides the defender down). Miss: defender sidesteps and
steps back clear, attacker sails past into empty air (`empty_air`, 0.72 s),
lands on foot and knee beyond where the defender stood and rises turning
back; ends standing/standing. Blocked: defender raises a two-forearm guard,
shoulder stops on the forearms (`catch`, 0.72 s), defender absorbs a step
back, attacker drops short to foot and knee and rises separated; ends
standing/standing.

Reference studied before animating, frame by frame: John Cena's jumping
shoulder block on Seth Rollins, 36-frame GIF
https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEipmHbGHUZiXWdjU4kIxJ53a-GUAMS7hvrj-dUBumpHy5OKDf6wG1XkdzDd73R9xU-KkSQTtgzC_Il0w_Prgi-WCC4pb7N8TwGSGIBI5q2LcaNDfRS5XwDYm_wd1joCSp2kwPNZB6jxaGY/s1600/John%20Cena%20-%20Multiples%20Jumping%20Shoulder%20Block.gif
— frames 0-3 sprint in, frame 4 both feet leave the mat with the lead
shoulder turned in, frame 5 exact impact (shoulder into upper chest),
frame 6 both men go down (attacker to hands/knees, defender flat on his
back), frames 7-11 attacker rolls through and rises while the defender
stays down; the second block at frames 26-35 (impact frames 28-29)
confirms the same leap, hands-and-knees landing and recovery. The move
sheet `docs/moves/flying_shoulder_block.md` agrees: short angled leap, near
shoulder leads, crouch/knee landing, stand near the contact point, no
cover.

- `hit-keys.png`: key stills (run start, strides, gather, drive, leap,
  impact, follow, descend, crouch landing, settle, recoil, rise, finish)
  in game, opposite, and reverse-casting rows, inspected before the full
  render. Shoulder meets the upper chest in both angles and both castings;
  full bodies, boots and mat in frame.
- `miss-blocked-keys.png`: miss/blocked keys, game and opposite rows. Miss
  sails clear past the retreating defender; blocked shoulder stops on the
  raised forearms.
- Continuous actual-model GIFs (game poser, sourceQualityModels Kojiro
  Sakamoto / Tane Whakatau, 24 fps, 39-42 frames each, full bodies/boots/
  mat): hit, miss, blocked, each in both castings (`-reverse`) plus
  opposite camera (`-opposite`). Continuous sequences inspected in strips;
  no teleporting, floor penetration or height jumps seen.

Checks: strict `move:check` ok; focused vitest moveFile+moveValidation
108 passed; prettier ok. `move:clips` advisory: 8 capsule overlap
intervals on the reference rigs, all at the blocked forearm catch contact;
advisory only, not a mesh test.

Residual: the miss sidestep reads mostly in depth from the game camera
(the opposite angle shows the clearance); legal in-game proof and Josh
visual decision still required before Ready.
