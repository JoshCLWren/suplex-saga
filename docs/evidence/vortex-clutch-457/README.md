# Vortex Clutch / Rolling Crossface (#457) evidence

Author: muse, model Muse Spark 1.3 (Meta). Draft only, no merge/deploy.
Typed `moves/vortex_clutch.json` only plus this evidence; shared plumbing
untouched. Rules, name, category and Draft status unchanged from the empty
Draft on main.

## Reference studied before animating

Chris Benoit Crippler Crossface (HWA 2000):
https://www.youtube.com/watch?v=1KFdv6L-7TY (29.97 fps, downloaded and
frame-inspected). Wrist capture beside the prone defender ~4.5-5.0 s,
kneel and clasp across the lower face ~5.5-6.25 s, seated pull bites
~6.75 s (frame ~202), sustained reclined pressure, release ~12.5 s.
The Vortex sheet (`docs/moves/vortex_clutch.md`) adds the differentiator:
turnover from supine, near arm trapped between the thighs, then the
attacker rolls outward onto his hip (roll -58 to -60) while the
defender's hips stay grounded and his rib cage twists 30-32 degrees
relative to the pelvis, chest lifted, free hand clawing the mat.

## Outcomes

- Hit: step in, capture near wrist/upper arm, collect, turnover
  supine to prone, thread the near arm between the thighs, clasp the
  lower face, corkscrew impact at 2.22 s as the attacker rolls outward
  and the defender's chest twists up, relax (`heldLoopFrom` 2.52 s) to
  held maximum second rotational pull (`heldPose` 2.82 s), separate
  unwind/rise/clear. Ends standing/down. No tap or surrender gesture in
  the held/wrench loop.
- Miss: defender rolls clear away before the capture is secured;
  attacker reaches empty mat and recovers standing, defender down.
- Blocked: defender yanks the trapped arm free, rolls to his side and
  shoves the attacker back seated; attacker withdraws standing,
  defender down.

## Evidence

Key stills inspected before the full render: `hit-keys.png` (game,
opposite and reverse-casting rows: start/collect/prone/thread/clasp/
corkscrew/held/clear) and `miss-blocked-keys.png` (both angles).
Continuous actual-model Kojiro Sakamoto / Tane Whakatau GIFs at 24 fps,
full bodies including boots and mat, both castings plus opposite
camera: hit 86 frames, miss 25, blocked 36 (`hit*.gif`, `miss*.gif`,
`blocked*.gif`).

## Checks

- Strict `move:check moves/vortex_clutch.json`: ok.
- Prettier: ok.
- Focused vitest `moveFile` + `moveValidation`: 108 passed.
- `move:clips` advisory: 229 capsule overlap intervals (wrist grips,
  thigh arm-scissor and face clasp contact; not a mesh test).

## Residual

The clasp and trapped arm read best in the game and opposite angles at
corkscrew/held; in reverse casting the attacker's near thigh partly
covers the trapped arm at maximum roll. Legal in-game proof and Josh's
visual decision are required before Ready.
