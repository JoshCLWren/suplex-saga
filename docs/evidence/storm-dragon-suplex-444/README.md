# Storm Dragon Suplex (#444) evidence

Author: muse, model Muse Spark 1.3 (Meta). Draft only, no merge/deploy.
Shared plumbing untouched; only `moves/storm_dragon_suplex.json` and this
evidence folder. Empty Draft authored as a full-nelson dragon suplex from
behind (turned_away rules, name, category and Draft status unchanged):
attacker reaches under both armpits, clasps hands behind the defender's
neck with the defender's elbows trapped high and chin forced down, dips to
load, arches overhead, defender lands shoulders/upper-back first at the
named impact, and the attacker holds the bridge pin (heldPose `bridge`)
before releasing and rising while the defender stays down. Hit ends
standing/down. Miss: defender ducks forward under the reaching arms, the
clasp closes on empty air, and he spins out to face the attacker. Blocked:
nelson locks, defender braces wide, pries the clasp apart, turns in and
shoves the attacker off. Miss/blocked end standing/standing.

Reference studied before animating: Kenny Omega snap dragon suplex
compilation, https://www.youtube.com/watch?v=P15luqQeSgk (30 fps). Opening
ground sequence: full nelson locked with trapped arms raised about
7.6-8.2 s, dip/load about 8.3 s, arch and lift about 8.4-8.6 s, release
with shoulders/neck/back landing at impact about 8.73 s (frame ~262),
attacker seated/kneeling recovery while the defender rolls to his knees
clutching his neck. The authored hit keeps the nelson lock, dip, arch and
shoulder-first landing, and holds the classic dragon bridge pin instead of
the snap release, matching the bridging trajectory of the closest built
sibling (German suplex) with the grip changed from waistlock to full
nelson.

- `hit-keys.png`: key stills (start, nelson locked, load, arch, tuck,
  impact, bridge, finish) in game, opposite, and reverse-casting angles,
  inspected before the full render.
- `miss-blocked-keys.png`: miss/blocked keys, game and opposite angles.
- Continuous actual-model GIFs (game poser, sourceQualityModels Kojiro
  Sakamoto / Tane Whakatau, 24 fps, full bodies/boots/mat): hit 64 frames,
  miss 27, blocked 38, each in both castings (`-reverse`) plus opposite
  camera (`-opposite`).

Checks: strict `move:check` ok; focused vitest moveFile+moveValidation
108 passed; prettier ok. `move:clips` advisory: 107 capsule overlap
intervals on the reference rigs (nelson arm contact and the inherited
bridge trajectory; the German sibling reports 90; advisory only, not a
mesh test).

Residual: the clasp sits behind the defender's neck and is partly hidden
in the game angle (clear in opposite/reverse); legal in-game proof and
Josh visual decision still required before Ready.
