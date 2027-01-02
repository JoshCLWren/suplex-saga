# Thunder Lariat / Wind-Up Lariat (#574) evidence

Author: muse, model Muse Spark 1.3 (Meta). Draft only, no merge/deploy.
Shared plumbing untouched; only `moves/thunder_lariat.json` and this evidence
folder. Empty Draft authored (rules, name, category and Draft status
unchanged), following `docs/moves/thunder_lariat.md`: unmistakable raised-arm
windup (arm high overhead at 0.17 s, cocked back level at 0.34 s), run-in,
forearm across the upper chest at impact 1.12 s, defender takes a full
backward airborne turn (inverted at 1.46 s) and lands flat on his back at
1.94 s while the attacker drops to one knee, then rises to guard; ends
standing/down. Miss: defender ducks under the level arm (`empty_air`,
1.12 s), attacker passes by and momentum drops him to one knee before he
rises and turns back; ends standing/standing. Blocked: defender catches the
forearm on raised guard forearms (`catch`, 1.12 s), braces and shoves the
attacker down to one knee; ends standing/standing.

Reference studied before animating, frame by frame (40 frames): Stan Hansen
lariat, raised arm windup frames 0-4, arm cocks back and charge frames
6-16, contact frame 18, receiver flips backward frames 20-22, back landing
frame 24, https://media1.tenor.com/m/0rZZjeag3H8AAAAC/lariat-wrestling.gif
This draft keeps the repo sheet's stylized full backward turn, knee drop
and flat finish instead of Hansen's standing follow-through.

- `hit-keys.png`: key stills (start, raise_arm, windup, open_arm, impact,
  inversion+knee, back_bump, finish) in game, opposite, and reverse-casting
  rows, inspected before the full render; the defender's flip travel was
  pushed forward after the first key pass put him directly over the kneeling
  attacker. Full bodies, boots and mat in frame in both angles and both
  castings.
- `miss-blocked-keys.png`: miss/blocked keys, game and opposite rows.
  Miss arm passes over the ducking defender and the attacker kneels past
  him; blocked forearm stops on the raised guard and the attacker is shoved
  to one knee.
- Continuous actual-model GIFs (game poser, sourceQualityModels Kojiro
  Sakamoto / Tane Whakatau, 24 fps, full bodies/boots/mat): hit 52 frames,
  miss 50, blocked 45, each in both castings (`-reverse`) plus opposite
  camera (`-opposite`). Continuous sequences inspected in strips; no
  teleporting, floor penetration or height jumps seen.

Checks: strict `move:check` ok; `move:clips` advisory 66 capsule overlap
intervals on the reference rigs (forearm/chest and guard-catch contact plus
close pass-by proximity; advisory only, not a mesh test); reference strip
ok. Focused tests, format and hosted check results are in the PR body.

Residual: at impact the forearm reads across the upper chest/neck in the
opposite angle and is partly occluded by the defender's shoulder in the
game angle; legal in-game proof and Josh visual decision still required
before Ready.
