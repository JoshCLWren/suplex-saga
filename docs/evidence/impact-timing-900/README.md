# Actual damage and exact authored impact (#900)

The prior normal-frame clock could advance 112→128 ms across an authored cue
at 127 ms and call the damage hook on the wrong drawn pose. Only late frames
had key/impact clamping. The old impact effect used nominal move power rather
than the result calculated by match rules, including multipliers and guard.

The new pure presentation mapping takes authored clip time, one named event
time and a normalized emphasis. The game derives emphasis from actual damage
and applies it only to authored landed moves. Up to 280 ms before contact,
anticipation slows slightly then accelerates into the existing contact; up to
180 ms after, the already-authored reaction decelerates briefly before
returning to normal. The inverse clock is deterministic across time partitions
(before event/key clamping); exact impact and end are unchanged author times.
Damage happens only after the actual cue was drawn. A bounded hit-stop can
finish on the final key before releasing, without paying damage again. Misses
and blocks keep original motion, cue and no damage. Reduced motion removes
clock emphasis, added stop, shake and particles for this authored path.

The editor and physical sampler still use authored time and the same poses;
no canonical move, contact, hold, size override, pose interpolation mode,
recovery path, camera zoom, stage transform or position is changed. This is
presentation timing, not a repair for an anatomically invalid impact or sparse
bad poses. A holder's wrench/release remains the original logic. Legacy stage
moves retain their original effect. Deliberate zoom and synthesized recoil
are deferred: no risk of introducing a new crop, extra motion or collision.

Numerical examples for the actual calculated damage in the test match (nominal
power shown only for the old comparison):

| Actual move / damage  | Old pause (ms) | New pause (ms) | New clip advances per hypothetical 16 ms wall tick (early / just before impact / just after) |
| --------------------- | -------------: | -------------: | -------------------------------------------------------------------------------------------- |
| Heavy Forearm / 24    |         78.182 |             39 | 15.06 / 19.39 / 14.39                                                                        |
| Fisherman Buster / 27 |            170 |           72.8 | 14.95 / 19.94 / 14.21                                                                        |

Actual wall-time frame intervals depend on render performance; these are
measured evaluations of the deterministic time mapping, not an asserted phone
FPS benchmark. The normal-clock bug and terminal hit-stop exact-once behavior
are explicitly covered in the stage tests.

## First phone-sized complete match (checkpoint e70e2bf5)

Kojiro Sakamoto versus Tane Whakatau, 390×844 browser, actual source-quality
selected models and existing Darius referee. The two legal Heavy Forearms and
Fisherman target use the prior test's one-shot low outcome RNG then restore
normal play. No health, price, stance, clock speed, legal menu or result is
injected. Observation-only instrumentation records clip time, actual damage,
health, common scale and ring envelope during actual drawing. Nine legal
player turns ended in Tane's natural pin victory, player lost $28; gym
standings 0–1 / 905 exact after genuine Continue. 413 actual native samples;
scale error 1.42e-14 and no projected rope excursion, no JS/HTTP/audio errors,
only two selected model requests. Actual referee hand-up/slap pairs present.
The player action reached each named cue at exact authored time, before
damage: Forearm 458.33 ms (24/23 damage), Fisherman 2020 ms (27), Body Slam
2880 ms (26), Stomp 633.3 ms (21). After each cue the next drawn sample has
the corresponding reduced target health. The remaining actions are ordinary
legal play, including a miss/block.

[Raw compact receipt](phone.json), [Fisherman impact drawn in the actual
pair surface](fisherman-impact.png), [phone result](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/impact-timing-900/match-result.png),
[genuine gym Continue](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/impact-timing-900/gym-reload.png). This is actual rendering and timing
evidence, not physical re-approval of those animations or full temporal
motion-quality certification. In particular, rendering uses software WebGL;
wall frame intervals are irregular and should not be interpreted as a target
hardware FPS claim. Existing authored key poses and source art are unchanged.

### Defect discovered during that run, and corrected

The Fisherman cue was drawn at 2020 ms and paid 27 damage, but it was followed
by the next drawn sample after only 20.6 ms wall time even though its planned
stop was 72.8 ms. The recorded next-frame freeze balance was -177.2 ms:
a stale 250 ms catch-up delta consumed the just-displayed stop. This is precisely
the sort of discrepancy the actual played match exposes. The authored-damage
path now starts the monotonic hit-stop deadline immediately after the named
pose is drawn. Until it expires, the stage does not advance. The next tick's
raw delta cannot count time before the cue; the legacy stage path is unchanged.
The stage regression test forces a 250 ms raw delta only 16 ms after contact
and confirms the remaining pause is the original stop minus 16 ms, and that
the terminal cue never pays twice. Source checkpoint 1a2b384c. The first
phone receipt is retained as reproduction; final post-fix actual match proof
will be added separately.
