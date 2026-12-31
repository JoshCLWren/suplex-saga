# Running Lariat · #495

Draft for Josh and independent review. The candidate branches from `19778f9`, which has the same live Running Lariat as `99dbed8`. Main and #748 stay untouched. The existing Ready flag is unchanged for import and match testing. No approval or promotion is implied.

## Watch the pass

[Shipped move](before.gif) · [Kojiro attacks](after.gif) · [Tane attacks](reverse.gif) · [Impact detail](contact.jpg) · [Phone match](phone-hit.png)

The original move held the head and stepped 0.345 m forward to impact. The new run covers 2.456 authored metres in 770 ms, with alternating footfalls, a brief flight between steps and the outside arm counterbalancing the sweep. The run is angled across the ring so the fixed game view can see the strike. Kojiro’s chest turns from 32° at 620 ms through −18° at contact to −51° at 860 ms. The right arm opens before the final foot plant. He runs past and turns as Tane takes a back bump. The late receiver poses adapt [#748’s landing](https://github.com/JoshCLWren/suplex-saga/commit/3bf7aa71192cf71141272d9cae343406b71cd594) with added sole clearance and a higher resting body.

The silent GIFs use 40 samples at 24 fps, rounded to milliseconds, with the final sample clamped to 1.62 s. The candidate views are the match viewing direction and a side view along the striking arm, which foreshortens the contact. The diagnostic cameras follow the midpoint. The shipped comparison uses the original side and three-quarter diagnostic views. See [original keys](before-keys.jpg), [candidate keys](after-keys.jpg), [reverse keys](reverse-keys.jpg), [miss](miss-keys.jpg), [guard](blocked-keys.jpg) and the [reference viewing log](references.md).

## What the numbers measure

The production `loadMen` path resolves the committed Kojiro Sakamoto and Tane Whakatau source-quality GLBs. Each clone uses `Skeleton`, `rosterMeasurements` and `filePlayback.draw(ms)`. For the posed mesh, select distinct world vertices with combined skin weight above 0.55 for each region. Use `skinProximity` against spine_02, spine_03 and neck_01. Distances are unsigned nearest sampled vertex pairs. An exact first triangle collision or signed penetration cannot be inferred. The floor samples instead use minimum world Y of the full posed mesh, including gear. Negative numbers are below the mat.

The authored hit sound and reaction key is **770 ms**, between regular GIF samples at 750 and 792 ms. Use the exact keys above for timing. With Kojiro attacking, the miss at that instant clears the chest by 763 mm. The block comes within 2.2 mm of the raised hands/forearms while keeping 190 mm from the chest. The file keeps the original eligibility, cost, power, hit/miss/block states and endings.

### First contact

A 1 ms scan from 744 through 771 ms uses a 10 mm proximity threshold. Kojiro’s forearm closes from 12.87 mm at 768 ms to **8.84 mm at 769 ms**, with his hand 22.84 mm away. In reverse, Tane’s upper arm closes from 11.03 mm at 754 ms to **6.73 mm at 755 ms**, with forearm 10.30 mm and hand 82.09 mm away. This puts the reverse contact 15 ms ahead of the common cue. At the cue the forearm is within 5.6° (Kojiro) or 7.4° (Tane) of perpendicular to the run, with 1.9° or 3.7° elbow flexion. Kojiro’s hand also brushes the chest in the follow-through.

Each triple gives upper arm / forearm / hand distance to the upper torso in millimetres. Floor pairs give attacker / receiver minimum height in millimetres.

| ms | Kojiro strikes | Floor | Tane strikes | Floor |
|---:|---:|---:|---:|---:|
| 744 | 136.55 / 137.90 / 139.02 | 38.4 / 0.1 | 60.89 / 74.95 / 123.67 | 9.3 / 0.3 |
| 765 | 41.17 / 25.94 / 33.62 | 36.4 / 0.1 | 0.49 / 0.99 / 64.61 | 6.7 / 0.3 |
| **770** | **20.23 / 5.25 / 21.17** | 0.2 / 0.1 | **0.70 / 0.89 / 59.23** | 0.2 / 0.3 |
| 775 | 17.23 / 1.36 / 14.97 | 0.3 / 62.9 | 0.86 / 1.15 / 61.41 | 0.2 / 64.4 |
| 790 | 19.85 / 0.51 / 10.33 | 0.5 / −1.2 | 0.60 / 0.90 / 55.70 | 0.2 / 27.4 |
| 810 | 5.74 / 0.62 / 1.37 | 0.7 / 8.1 | 0.36 / 0.46 / 35.87 | 0.2 / 36.9 |

Receiver height at 1170 ms is 3.5 mm for Tane and 0.6 mm for Kojiro. At 1620 ms it is −2.0 mm and 0.2 mm respectively. The small attacker / medium defender override lowers Kojiro’s landing, previously 62.7 mm high at 1170 ms. Residual sole or gear clipping and foot drift need visual review. Only these two bodies were measured.

### Reproduction and scope

Open `/file-editor` from `pnpm editor`, select Running Lariat and these wrestlers, then inspect the impact key and swap roles. The initial pass covered hit, miss and block in the editor and [Import Move](import.png) with reload on the title screen. The old static bundle fell back to art with missing animation data. The current in-memory development build played the imported move in a 390 × 844 singles match and [returned to the menu](return.png). The test selected the move through the game menu handler with controlled eligibility and hit RNG. The opponent slot used Tane’s model while the HUD kept Esteban’s name. The phone capture preceded the final floor adjustments. No hosted or physical device test.

The strict `pnpm move:check moves/running_lariat.json` and 165 focused tests across nine files passed on the final move. The full `pnpm check --pool=threads --testTimeout=120000 --maxWorkers=1` passed all 1001 tests in a run started before the last floor edits. The longer timeout and single worker avoided local timeouts. Restore only `moves/running_lariat.json` from the base to revert the gameplay change.
