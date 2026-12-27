# Top-rope splash (#280), v1

Independent visual review of the actual 99-frame GIF and final frame sheet: **7.5/10** (Dot Astra, separate visual-review worker).

- The corner rise, deep reload, two-foot push and visible upward arc read as a top-rope dive; frames 30–49 show a broad horizontal body approaching B.
- B remains grounded and still before contact; the shoulder curl/leg kick begin after the visible hit. A clears B and stands deliberately.
- Residual: output frames 51–52 pitch A's boots up rather abruptly and they remain high through the drape (through about frame 69). This reads as a slightly exaggerated chest flop rather than the sheet's shallow rebound. It is not a review blocker; polish the leg trajectory in a later pass if the owner wants it, without weakening the gate.

## Physical checks

Authored 31-row sheet drives 99 output poses at 30 fps. The corner is the real replayable support from current main, including both rope contact anchors, 1.35 m physical pad, and wide camera. No grips or overlap allowances. Both boot proxies stay fixed during the prelaunch plant; actual boot minima on pad 1.3359–1.3499 m, with heel-rise-toe windows at launch. A pelvis rises from 2.13 m (output f26) to 2.42 m (f33), +29 cm. Airborne lowest actual mesh remains at least 8.87 cm above mat until f51; B's lowest mesh remains on mat. Minimum A–B proxy gap f51 is +3.14 cm; the chest–chest gap on f52 is +0.28 cm, then chest contact depth 0.92–1.05 cm through drape. No body-penetration errors. Measured thumb-tip ground penetration in initial attempts was corrected by wrist orientation; late recovery knee overlap was corrected by delaying the tuck until A cleared B. No shared pose or validator edits.

Actual unchanged `check_move.sh top_rope_splash v1` on b1a56002 printed:

```
RENDERED 99 frames
VALIDATION PASS: 0 errors, 1 warnings
top_rope_splash builder vs replay: EQUIVALENT: worst 0.0000 mm, 99 frames
13 pose baselines equivalent
Ran 33 tests ... OK
GATE PASS (top_rope_splash)
```

One artistic pop warning remains (12 frames, worst 55 cm/frame²); see independent visual review above. The subsequent optional-channel update on main is checked independently by replay and complete pose equivalence. Exact integration receipt in PR. No local `pnpm check` (workspace disk constraint); hosted CI verifies the game check.

Model: gpt-6.2-astra
