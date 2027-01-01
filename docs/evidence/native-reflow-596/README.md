# Native-model stage reflow on live orientation change (#596 / #617)

## Reproduced defect

A normal actual 390×844 Kojiro vs Tane Body Slam exchange was rotated during native playback to 844×390. At clip 1200ms the support sprites and official had a new shared stage scale of 65.55283 px/m and floor 219.08, but the live native pair still used the old portrait 102.42243 px/m and floor 540.47. Both men were below the landscape command HUD; max scale mismatch was 36.86961 px/m. The official's position also remained at the old portrait home. This was an existing resize/world placement defect; the new stage-calibration fix exposed it with instrumentation, but did not cause it.

## Fix

When the stage reference metre or current layout homes change, reproject the active or held pair's world transform at the same displayed local authored sample: common metre, relative origin/floor, approach endpoints, target endpoint and fit envelope, plus the actual pad for a dive. Keep the existing clip clock, leg durations, impact/blocked/held state and physical contact offsets unchanged. A static hold redraws only when actual reflow needs it, without replaying impact. The official's reference physical scale, position and numeric tween coordinates reproject together without restarting the walk/count or altering callback progression. No move data, stat, art, gear, source geometry, or new per-fighter scale.

## Actual browser proof

[Before empty landscape stage, corrected all three visible, and fixed portrait round trip](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/native-reflow-596/rotation.jpg). Same-sample controlled visual observation: ordinary actual Body Slam, freeze only the local diagnostic sample clock at 321.66 ms before resizing; same actual move key state and local hip positions across portrait→landscape→portrait. Stage scale 102.42243→65.55283→102.42243 px/m for native pair AND both support sprites AND referee, world floor 540.47024→219.08→540.47024, Darius home x/y 195/499.33896→422/191.82→195/499.33896. Both bodies and referee are fully visible in landscape. The test software Chromium target crashed after unfreezing this diagnostic copy, so this fixed-sample run alone is not proof of menu return.

Separate **unfrozen normal game** repeat, no sample hold or match-state injection: Body Slam native at 284.98 ms portrait, landscape 1400 ms at actual new shared 65.55283px/m/floor219.08; return portrait; rival Knife-Edge Chop native followed at 102.42243 px/m; regular player menu restored. 47 actual native frames sampled, max physical scale error 1.42×10^-14 px/m (floating precision), zero failed requests or Javascript errors. Real current models/official/ring throughout. See [old uncontrolled receipt](before-unfrozen.json), [corrected same-sample receipt](after-same-sample.json) and [corrected normal completion receipt](after-unfrozen.json). The screenshot is responsive Chromium touch simulation, not physical hardware.

Pure numeric tests cover both approach directions, exact contact-relative metre invariance and portrait/landscape round-trips, ground coordinates, both actual dive pad anchors, and referee tween offsets/progress. Runtime ModelMoves test covers player and rival strike plus held Camel Clutch, active and held resize, exact same clip, no repeated impact, same relative contact, scale on every live frame and restored support. Full combined test suite 1,065 passed; independent source review required.

Model: gpt-6.2-astra

## Full combined release match (exact source 1b8f1b4f46fd8c408f58396eb5adc77767fb23a6)

[Sampled whole-match contact sheet](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/native-reflow-596/fullmatch.jpg) and [machine-readable receipt](fullmatch.json): actual 390×844 Kojiro vs Tane with Darius, selected from title and booked through the ordinary gym. Deterministic normal RNG seed 12; no injected health, stance, or move state. The player selected legal menus only. Five player turns included Body Slam twice, the revised Running Lariat twice (26 damage each), and Boston Crab; the rival answered with Headbutt, Quick Jab, Running Big Boot and Leg Drop. Natural Boston Crab submission victory and return to the gym with 1 W / 0 L at level 2.

333 native frames sampled to compare physical pixels per metre of live pair, both support atlases, and official against the common stage scale. Maximum absolute discrepancy 1.42e-14, zero mismatches and zero failed HTTP/JS requests. The actual screenshot sequence shows complete bodies in approach, strike, landing and recovery; intentional global camera framing changes affect the entire ring, not wrestler proportions. This checks physical scale, not pose-dependent silhouette height. Held and active orientation invariance is also covered by the tests and separate browser receipts above. No physical hardware test.

Exact reviewed move transferred from #766 head f48d0b7ad24c2097b03b22273b7ae9e4e05beff9 (Ready status and rules unchanged, reviewed move and evidence blobs only). Perch and height candidates are exact #786 and #787 reviewed source trees plus the separate orientation regression fix. Full local pnpm check: 1065 tests in 191 suites and build passed; Running Lariat move:check passed.
