# Northern Lights #431 evidence

Authored empty Draft `moves/northern_lights.json`, rules preserved (stamina 22,
momentum 10, power 1.3, foe standing). Kept Draft; no merge/deploy.

Reference studied before animating: Alicia Fox Northern Lights suplex on
Bayley,
https://tenor.com/view/alicia-fox-bayley-northern-lights-suplex-wwe-raw-gif-10109328
(48 frames, 10 fps). Duck under arm and waistlock about frame 25 (2.5 s), lift
overhead frames 27-29, shoulder-blade impact frame 31 (about 3.1 s), then
sustained high bridge with feet planted and defender shoulders pinned frames
32-47. Also using repo sheet `docs/moves/northern_lights.md`.

Outcomes:

- Hit (2.58 s, standing/down): step in, duck under, waistlock load, drive and
  lift overhead, invert, shoulder-blade impact at 1.26 s (`impact`), compress
  into a sustained bridge hold with defender shoulders down, release, roll
  clear, kneel and rise to guard.
- Miss (1.30 s, standing/standing): attacker ducks under but defender steps
  away, attacker stumbles past and recovers to guard.
- Blocked (1.30 s, standing/standing): defender posts against the duck-under,
  stalls the waistlock, shoves attacker off, both reset to guard.

Evidence: continuous actual-model GIFs (game poser, sourceQualityModels Kojiro
Sakamoto / Tane Whakatau) at 24 fps, full bodies and mat in frame: hit (63
frames), miss (32) and blocked (32) in both castings from the game angle, plus
hit/miss/blocked from the opposite angle. `hit-keys.png` shows hit keys from
game and opposite angles. Key poses were inspected from both angles before the
full render.

Checks (no pnpm binary in this shell; bundled equivalents run):

- `move:check moves/northern_lights.json` ok.
- `move:clips` advisory: 196 capsule overlap intervals, mostly waistlock,
  lift and bridge contact. Advisory only, not a mesh test.
- `move:strip --reference all medium medium` ok.
- Focused vitest, lint, file-size and format results: see PR receipt.
- Headless physical checker could not run in this shell: the shared
  node_modules lacks the `three-mesh-bvh` package the current checker imports.
  Unknown is not approval; visual key/GIF inspection above is the evidence.

Residuals: legal in-game match proof and Josh visual decision still required
before Ready. Independent different-model review requested.
