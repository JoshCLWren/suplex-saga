# Belly to belly v3 — independent artistic review

Reviewer: separate native Astra worker, not the builder.

**Score: 7.8/10, ready for duet.** All 65 decoded GIF frames inspected, recovery f39–47 visibly continuous (curl → turn side → advance knee → upright kneel → rise), no teleport. Clasp and throw remain readable. B hangs rather high at f25–29 and reaction is restrained; nonblocking.

Actual final GIF blob a3eb0d32654932be84e9554f4e6631e7cc5a7ba4; actual frame-sheet blob 8ddd8a625b980074c173243fd8f2806bbd490bd1.

## Measured builder receipts

Duet's remaining issue was the recovery snap from output f43 to f45. The early roll keys now include explicit interpolated ankle/pole positions, progressive root roll and earlier hand transition; toe orientations and late knee turn also eased. All B channels, timing, clasp, actual throw/landing, the settled standing pose and all rule bytes remain unchanged.

Consecutive Euclidean displacement in replay samples f39–52 (zero-based GIF frames, cm), both capsule endpoints for boots/toes and joint head for knees/head:

| Part | v2 max step | v3 max step |
| --- | ---: | ---: |
| Left boot, including toe end | 86.51 | 19.15 |
| Right boot, including toe end | 79.48 | 19.07 |
| Left knee head | 50.42 | 18.90 |
| Right knee head | 43.22 | 18.25 |
| Head base | 28.76 | 19.11 |

Head distal endpoint max 21.23 cm once at f46 (not a boot or knee); all boot, toe and calf proxy endpoints remain under 20 cm throughout the measured recovery. Right knee support f45–49 preserved; standing ankle displacement f52–64 exactly zero. Lockup was not touched: rules blob remains 02b84c4d6ff50c89fcf615d9c669f3567abdd1df, including the existing measured lockup caps.

`tools/blender/check_move.sh belly_to_belly v3` printed **GATE PASS**, 65 rendered frames, zero errors and three reported warnings (slight measured lockup overlap; A/B acceleration warnings, including A f45 and f50 but no large consecutive boot/knee step). Builder versus replay 0.0000 mm; all 15 current pose baselines, including kneeling_side_slam, equivalent; 33 rules unit tests passed. The tested Blender tree matches the latest main. Artistic review only, not native GitHub approval.

Model: gpt-6.2-astra
