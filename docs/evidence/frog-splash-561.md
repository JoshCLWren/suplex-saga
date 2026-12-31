# Frog Splash (#561) evidence

Draft only, awaiting Josh visual approval. Model: Muse Spark 1.3 (muse). Review-fix pass on PR #788,
synced with main `f05cffc`.

Reference inspected frame by frame (29 frames, 2.9 s): Rob Van Dam Five-Star Frog Splash,
https://media1.tenor.com/m/NwlpyKTSvS4AAAAC/rob-van-dam-rvd.gif — crouched perch, launch, deep
mid-air tuck with knees bent and arms pulled in, late extension, broad belly/chest landing with legs
trailing, recoil roll clutching ribs, then a cover across the defender. Launch/tuck kept from the
reviewed draft; landing/cover, blocked and miss reworked to match that shape.

Changes: hit lands diagonally across the defender (facing -62 at impact) with both legs extended and
trailing into the clear camera-side lane, hands planted either side, recoil clutching ribs with far
hand planted, settle/cover lying across the chest with near arm hooking the defender's near thigh and
legs straight in the side lane. Defender arms/legs splayed clear. Blocked adds a `deflect` key at
1.34 s: arms tucked to own belly, body deflected early into the clear side lane, bounce and beside
offset back from the defender. Miss defender rolls toward the camera lane from the tuck onward
(`roll_away` key at 1.12 s) while the attacker splashes the empty away lane, leaving a visible floor
gap at impact, recoil and kneel. Legal ends unchanged: down/down all outcomes, rules/status draft
unchanged, no camera/mechanics/other moves touched.

Evidence (actual source-quality Kojiro Sakamoto and Tane Whakatau, exact game poser, full bodies):

- `frog-splash-561-before.gif` — reviewed draft (12 pose snapshots).
- `frog-splash-561-after.gif` — continuous interpolated hit, Kojiro casting, 55 frames at 24 fps.
- `frog-splash-561-reverse.gif` — continuous interpolated hit, Tane casting, 55 frames at 24 fps.
- `frog-splash-561-miss.gif`, `frog-splash-561-blocked.gif` — continuous, 50 frames at 24 fps.
- `frog-splash-561-hit.png`, `-reverse.png`, `-miss.png`, `-blocked.png` — labelled key sheets.
- `frog-splash-561-impact.png` — impact/cover/deflect/empty-mat from side, opposite and overhead;
  overhead shows attacker legs clear of defender legs and the miss/blocked floor gaps.
- `frog-splash-561-phone.png` — extend/impact/cover at 390x844 each, full bodies in frame.
- `frog-splash-561-editor-phone.png` — earlier 390x844 editor load proof.

Hands/feet/interpenetration inspected at every key and in the overhead row: no leg pile, no visible
mesh interpenetration; chest/belly contact at impact and cover is intentional. Capsule scanner
(`move:clips`, 1.80 m reference rigs, advisory): 20 shallow intervals, mostly arm/chest contact and
the defender's relaxed arm during the miss roll; the reviewed thigh/thigh 11 cm, shin/thigh 8 cm and
blocked hand/hips/foot sweeps are gone. Not a mesh test. No physical handset or hosted deployment
tested; Josh still owns visual approval.
