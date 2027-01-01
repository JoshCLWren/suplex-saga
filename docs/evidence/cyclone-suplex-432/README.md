# Cyclone Suplex #432 evidence

Authored empty Draft `moves/cyclone_suplex.json` (Spinning Vertical Suplex),
rules preserved (grapple, foe standing, stamina 24, momentum 15, power 1.35,
foeHealthMax 80). Kept Draft; no merge/deploy.

Reference studied before animating: Vinny Wasco gives Cam Gates a spinning
vertical suplex, https://www.youtube.com/watch?v=hsKsJ_P4MFg . Extracted
frames: front facelock and lift from about 5.5 s, defender inverted about
6.25 s, attacker turns under the inverted defender about 6.5-6.75 s, both
fall backward, defender upper back impact about 7.25 s, attacker down beside
him then recovering while defender stays down. Also repo sheet
`docs/moves/cyclone_suplex.md`, which specifies one complete revolution
while inverted with alternating steps, then the backward fall; the vertical
suplex hit track supplied the facelock, lift and fall poses.

Outcomes:
- Hit (5.14 s, standing/down): facelock, load, lift to inverted balance at
  1.30 s, small counterturn, one full 360 degree revolution stepping under
  the defender (facelock, waist grip and draped arm held throughout,
  defender trailing the turn slightly), brake with both feet set at 2.74 s,
  backward fall, defender shoulder-blade impact at 3.39 s (`impact`, slam),
  settle, attacker sits up, turns to a knee and stands facing the downed
  defender.
- Miss (1.46 s, standing/standing): defender slips the facelock and steps
  clear, attacker spins a full empty turn on alternating pivot/step feet and
  stumbles back to guard (`empty_spin_1`, whoosh).
- Blocked (1.22 s, standing/standing): defender braces and dead-weights the
  lift, attacker stalls low at 0.58 s (`stall`, hit), is shoved off and both
  reset to guard.

Evidence: continuous actual-model GIFs (game poser, sourceQualityModels
Kojiro Sakamoto / Tane Whakatau) at 24 fps: hit, miss and blocked in both
castings from the game angle, plus hit/miss/blocked from the opposite angle.
`hit-keys.png` is the real-model key-pose strip. Key poses were inspected
from both angles before the full render.

Checks (no pnpm binary in this shell; bundled equivalents run):
- `move:check moves/cyclone_suplex.json` ok.
- `move:clips` advisory: 118 capsule overlap intervals (hit 80, miss 22,
  blocked 16), mostly facelock/waist-grip/draped-arm contact. Advisory only,
  not a mesh test.
- `move:strip --reference all medium medium` ok; real-model key stills both
  angles ok.
- typecheck ok. Focused vitest `moveFile` + `moveGameFiles`: 120 passed,
  1 failed, the pre-existing top_rope_shooting_star_press prone test timing
  out (also seen on the Fisherman Buster and Flying Crossbody runs),
  unrelated to this move. CI is the authority.

Residuals: legal in-game match proof and Josh visual decision still required
before Ready. Independent different-model review requested.
