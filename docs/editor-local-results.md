# Editor Local Checks Results (`dot/local-checks-agy`)

- **Date:** 2026-12-29
- **Branch / HEAD:** `dot/local-checks-agy` (`e6e0d77fbc558aafab20422143a095aef9e67f13`)
- **Environment:** Node `v24.13.1`, pnpm `10.15.0`, Google Chrome (`/opt/google/chrome/google-chrome`), `playwright-core`, `assets/3d/packs` symlinked with 135 `men*.bin` files (`~155 MB`), `assets/3d/match/wrestler.glb` (`10.8 MB`).
- **Image inspection:** All 20 screenshots under `docs/evidence/editor-local/` (plus `tools/playtest/shots/career_03_booking.png`) were visually inspected directly.
- **Repo cleanliness:** No source code modified; `moves/german_suplex.json` restored after extraction; `dist/bundle.js` rebuilt unchanged; move editor server stopped after testing.

---

## Summary Table

| Check | Status | Key Note / Screenshot |
|---|---|---|
| Asset presence (`assets/3d/packs`, `wrestler.glb`) | **pass** | 135 `men*.bin` packs; zero `painted_a.glb`/`painted_b.glb` stand-in requests |
| `wrestler.glb` animation inventory | **fail** | 53 animations (20 A/B move pairs); **5 clip setup pairs missing** (`leg_drop`, `running_big_boot`, `sidewalk_slam`, `stomp`, `superkick`) |
| Editor initial load at 1280×800 | **pass** | 25 moves, 421 roster entries, fits in viewport (`1280×800`); `Draft blocked` wraps to a 2nd row (`01_editor_1280_initial.png`) |
| Console / HTTP errors in editor | **fail** | One 404 console error: `/favicon.ico` (`HTTP 404`); no page errors or asset request failures |
| Fixed views (`front`, `side`, `top`, `behind`, `orbit`) & orbit drag | **pass** | 5/5 distinct stage renders; orbit drag changed stage render (`02_editor_1280_orbit.png`) |
| Second actual roster pair (including bulky/smaller) | **pass** (visual defect noted) | `krag-slagfist` / `akira-hayashi` loaded real packs (`men31.bin`, `men0.bin`) and updated canvas; clipping overlay reported 57 overlaps in `stand` and covered Krag in solid red (`03_editor_1280_pair2.png`) |
| Move selection, all keys, and intermediate scrub | **pass** (visual defects noted) | `german_suplex` loaded 45 keys; all 45 keys showed 10 handles; mid-scrub showed 0 handles (`04_editor_1280_midpose_clip.png`); tick labels overlap heavily; clipping blobs obscure both wrestlers |
| Drag limb & hips + pinned/locked anchor release | **pass** | Locked anchor rejected drag with `"Locked anchor: enable Release anchor before dragging this limb."`; unlocked handle moved and updated canvas; `#release` auto-unchecked after drag (`05_editor_1280_drag_limb_hips.png`) |
| Turn and blend | **pass** | `#blend-before=0.1`, `#blend-after=0.1`, `attacker chest.bend +20°` changed render; status `"Edited keys: locked"` (`06_editor_1280_turn_blend.png`); standalone `body_slam` turn also confirmed pixel diff |
| Play loop & independent speed button | **pass** | Speed cycled `0.5× → 1× → 0.25× → 0.5×`; Play/Pause toggled independently and advanced clock (`0.23s → 0.55s`) |
| Drag named key tick | **pass** | Dragged `locked` tick: `locked (0.2333s)` → `locked (0.263s)` |
| Set impact & Undo | **pass** | `Set impact` marked `locked` (`aria-label="locked (impact)"`, count 1); `Undo` removed it (count 0) |
| Ready validation & Export (draft & ready) | **pass** | `body_slam`: Ready succeeded (`"Ready version saved"`), export JSON `status: "ready"`. `german_suplex`: Ready correctly rejected missing `miss`/`blocked` results and export stayed `status: "draft"` |
| Reload & restore older revision (IndexedDB) | **pass** | After reload, `body_slam` reopened `#3` and listed `#3 ready`, `#2 draft`, `#1 draft`; restoring `#1` saved new draft revision `#4`. `german_suplex` also showed `"Reopened version #7"` (`07_editor_1280_timeline_ready_restore.png`) |
| Editor phone width (390×844) | **pass** (layout defects noted) | Renders with no horizontal overflow (`scrollW=390`), **but** wrapped controls push the stage to the bottom edge so only wrestler heads show initially (`08_editor_390_phone.png`), and timeline tick labels pile illegibly when narrow (`09_editor_390_phone_clip.png`) |
| Hand pose, gaze, & New move dialog | **pass** | `Set fingers` & `Set gaze` updated status (`"Updated attacker at stand."`); `New move` opened `<dialog open>` and closed cleanly |
| `pnpm move:from-clip body_slam --compare` | **pass** (timing mismatch noted) | Wrote 87 PNGs to `node_modules/.cache/compare`; at frame 43 original clip has defender flat on mat while owner's longer `body_slam.json` (4.30s) still holds defender upside down (`10_compare_body_slam_mid.png`) |
| `pnpm move:from-clip german_suplex` + `move:check` | **pass** (contact diff noted) | Extracted 44 poses; `move:check` printed `ok moves/german_suplex.json`; diff replaced named contacts (`first_landing`, `bridge_pin`, etc.) with `attacker_left_hand`, `attacker_right_hand`, `defender_left_hand`, `defender_right_hand` |
| `pnpm move:from-clip german_suplex --compare` | **pass** (visual notes) | Wrote 53 PNGs; bridge pose matches original very closely (`11_compare_german_suplex_mid.png`), post-landing roll matches closely with slight ankle twist on attacker's right shin (`12_compare_german_suplex_impact.png`); camera slightly crops left edge |
| `pnpm move:strip german_suplex hit` | **pass** (timing note) | Wrote `node_modules/.cache/german_suplex-hit.png` (`13_strip_german_suplex_hit.png`); `1.13s impact` occurs while defender is still mid-air (landing/bridge is at `1.20s–1.23s`) |
| `pnpm build` | **pass** | `dist/bundle.js 7.5mb` built in 430ms (unchanged vs HEAD) |
| `node tools/playtest/career.mjs` (390×844) | **pass** (visual defects noted) | Full career path completed in 3 turns with 0 page errors / 0 off-screen buttons (`14`–`20`); see visual notes below |
| Manual full match at 390×844 with edited & new move | **not done** | Only automated `career.mjs` default moves were run |
| Second roster pairing in playable match gate | **not done** | Only the `career.mjs` matchup (`Phone Tester` vs `Sorel Orbit of Quarry`) was played |
| Hosted `VersionStore` acceptance | **not done** | Not implemented yet; Ready saves only to browser IndexedDB |
| Remaining 22/23 clip extractions / Top Rope Splash | **not done** | Outside the specific `body_slam`/`german_suplex` commands run here; 5 pairs missing from `wrestler.glb` |
| Exact numeric `small`/`huge` height check | **not done** | Tested visually distinct bulky/smaller pair (`krag-slagfist` / `akira-hayashi`), did not read `Skeleton.height()` directly in the page |

---

## Detailed Checks

### 1. Asset & `wrestler.glb` Animation Inventory
- **Command:**
  ```sh
  node -e "const fs=require('fs'),buf=fs.readFileSync('assets/3d/match/wrestler.glb'),jsonLen=buf.readUInt32LE(12),gltf=JSON.parse(buf.slice(20,20+jsonLen).toString('utf8'));const names=(gltf.animations||[]).map(a=>a.name).sort();console.log(names.length,names.join('\n'));"
  ```
- **Result:** **fail** (missing 5 move clip pairs relative to the 25 setups in `tools/moves/clips/`).
  - Total animations: **53** (13 generic: `Death01`, `Hit_Chest`, `Hit_Head`, `Idle_Loop`, `Jump_Land`, `Jump_Loop`, `Jump_Start`, `Pistol_Shoot`, `Punch_Jab`, `Roll`, `Sitting_Enter`, `Sitting_Exit`, `Walk_Loop`; plus **20 A/B move pairs**).
  - Present A/B pairs (20): `anvil_press_slam`, `belly_to_belly`, `big_boot`, `blaze_chop`, `body_slam`, `camel_clutch`, `elbow_smash`, `european_uppercut`, `exploder_suplex`, `german_suplex`, `haymaker`, `iron_forearm`, `kneeling_side_slam`, `knife_edge_chop`, `quick_jabs`, `running_lariat`, `snap_suplex`, `titan_pile_slam`, `top_rope_splash`, `vertical_suplex`.
  - **Missing A/B pairs (5):** `leg_drop`, `running_big_boot`, `sidewalk_slam`, `stomp`, `superkick`.

### 2. Move Editor (`http://127.0.0.1:8001/file-editor`)
- **Server command:** `pnpm editor` (stopped after checks completed).
- **Browser harness:** Google Chrome headless via `playwright-core` with `--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist`.
- **Note on pixel comparison:** WebGL canvas `toDataURL()` returned identical blank frames because `preserveDrawingBuffer` is false by default in Three.js; follow-up verification compared actual `#stage` Playwright screenshot hashes, which confirmed pixel changes on all tested interactions.

1. **Initial load (1280×800)** — **pass**
   - Status: `"Ready; select a key to drag."`
   - Moves: `25`, Roster options: `421`, default pair: `akira-hayashi` / `alembir-calx`, default move: `body_slam` (`hit`, 14 keys, 10 handles at `stand`, clock `0.00s / 4.30s`).
   - Layout: `scrollW=1280`, `scrollH=800` (fits in viewport). Canvas: `1262×418`. `Draft blocked` button wraps onto its own row under `Front`.
   - Assets: `200 men0.bin`; zero stand-in (`painted_a.glb`/`painted_b.glb`) requests.
   - Screenshot: `docs/evidence/editor-local/01_editor_1280_initial.png`

2. **Console / HTTP errors** — **fail**
   - One console error on initial load: `Failed to load resource: the server responded with a status of 404 (Not Found)`.
   - Verified with `curl -sS -o /dev/null -w "favicon:%{http_code}\n" http://127.0.0.1:8001/favicon.ico` → `favicon:404`.
   - Page errors: none. Failed asset/CDN requests: none.

3. **Fixed views & orbit** — **pass**
   - Clicked `#front`, `#side`, `#top`, `#behind`, `#orbit`, then dragged background `(x+25, y+25) → (x+180, y+90)`.
   - Stage screenshot hashes: `front=27316:814a0026`, `side=31233:323c4f7`, `top=22849:ade016a1`, `behind=42051:b521250d`, `orbit=42853:96280ffb` (`5/5` unique; orbit drag changed render: `true`).
   - Screenshot: `docs/evidence/editor-local/02_editor_1280_orbit.png`

4. **Second roster pair** — **pass** (visual defect noted)
   - Selected `krag-slagfist` / `akira-hayashi` (`200 men31.bin`, `200 men0.bin`; zero stand-ins). Stage render changed (`true`).
   - Visual finding: Even in neutral `stand`, clipping summary reported `57 overlaps · at stand, attacker's hips is 50 cm inside attacker's chest` (vs `17 overlaps · 24 cm` for `akira-hayashi` / `alembir-calx`), painting Krag's body mostly solid red.
   - Screenshot: `docs/evidence/editor-local/03_editor_1280_pair2.png`

5. **Move select, all keys, and intermediate scrub** — **pass** (visual defects noted)
   - Selected `german_suplex` (`45` keys). Every key displayed `10` handle markers; scrubbing to midpoint (`1.300s`) hid markers (`0`) and rendered smoothly.
   - Clipping summary at `1.30s`: `78 overlaps · at 1.30s, attacker's hips is 50 cm inside attacker's chest`. Detail text confirmed mesh-measured capsules (`attacker 17/17, defender 16/17`).
   - Visual finding: All 45 tick labels overlap heavily along the desktop timeline bar; red clipping blobs heavily obscure both characters during close holds (`134 overlaps` at `locked`).
   - Screenshot: `docs/evidence/editor-local/04_editor_1280_midpose_clip.png`

6. **Drag limb/hips & anchor lock/release** — **pass**
   - At `german_suplex` `locked`, `8/10` handles were locked. Dragging a locked handle reported: `"Locked anchor: enable Release anchor before dragging this limb."`
   - Dragging unlocked `attacker hips` moved marker position from `(684.135px, 212.562px)` to `(713.135px, 181.562px)`. Checking `#release` before dragging auto-unchecked `#release` after pointer release (`true`).
   - Screenshot: `docs/evidence/editor-local/05_editor_1280_drag_limb_hips.png`

7. **Turn & blend** — **pass**
   - Set `#blend-before=0.1`, `#blend-after=0.1`, `attacker`, `chest.bend`, `20°`, clicked `Apply turn`. Status: `"Edited keys: locked"`.
   - Separate pixel-hash check on `body_slam` (`stand`, `chest.bend +20°`) confirmed stage render changed (`true`, status `"Edited keys: stand"`).
   - Screenshot: `docs/evidence/editor-local/06_editor_1280_turn_blend.png`

8. **Play loop & independent speed control** — **pass**
   - `#speed` cycled `0.5× → 1× → 0.25× → 0.5×` without affecting playback.
   - `#play` toggled `Play → Pause → Play`; clock advanced from `0.23s / 2.60s` to `0.55s / 2.60s` in 700ms.

9. **Drag named key, Set impact, Undo, Ready, Export, Reload & Restore** — **pass**
   - Dragged `locked` tick: `locked (0.2333s)` → `locked (0.263s)`.
   - `Set impact` added `aria-label="locked (impact)"` (count `1`); `Undo` removed it (count `0`).
   - Exported `draft` JSON from `german_suplex` (`status: "draft"`).
   - Clicking `Ready` on `german_suplex` correctly errored:
     ```
     Error: results: a ready move needs a "miss" result.
     results: a ready move needs a "blocked" result.
     ```
     and exported JSON remained `status: "draft"`.
   - Clicking `Ready` on `body_slam` (after edit) succeeded (`"Ready version saved"`) and exported JSON had `status: "ready"`.
   - Reloading reopened `body_slam` at `Reopened version #3` with saved history `#3 ready`, `#2 draft`, `#1 draft` in IndexedDB. Selecting `#1` and clicking `Restore version` saved a new draft revision (`"Draft saved"`, count `4`).
   - On `german_suplex`, reload also showed `Reopened version #7` visibly in the screenshot. (Our first script read `<select>` options before the async IndexedDB `show()` populated; re-check waited and verified the full option list and restore flow.)
   - Screenshot: `docs/evidence/editor-local/07_editor_1280_timeline_ready_restore.png`

10. **Phone viewport (390×844)** — **pass** (layout defects noted)
    - `innerW=390`, `scrollW=390` (no horizontal overflow), `scrollH=1155`, `canvasW=372`, `canvasH=418`.
    - Visual findings:
      - Stacked control rows push the stage down to the very bottom of the first viewport (only the tops of both heads show without scrolling).
      - When scrolled to the stage and timeline, the `body_slam` tick labels stack on top of each other unreadably inside the narrow track next to `Play`, `0.5×`, and `1.94s / 4.30s`.
    - Screenshots: `docs/evidence/editor-local/08_editor_390_phone.png`, `docs/evidence/editor-local/09_editor_390_phone_clip.png`

11. **Detail controls & New move dialog** — **pass**
    - `Set fingers` (`fist`) → `"Updated attacker at stand."`
    - `Set gaze` (`15°`, `10°`) → `"Updated attacker at stand."`
    - `New move` opened `<dialog open>` and `Close` dismissed it cleanly.

### 3. Extract / Compare Real Clips
- **Commands:**
  ```sh
  pnpm move:from-clip body_slam --compare
  pnpm move:from-clip german_suplex
  pnpm move:check moves/german_suplex.json
  git diff --stat moves/german_suplex.json
  pnpm move:from-clip german_suplex --compare
  pnpm move:strip german_suplex hit
  git checkout -- moves/german_suplex.json
  ```
- **`body_slam --compare`** — **pass** (timing mismatch noted)
  - Wrote 87 PNGs to `node_modules/.cache/compare`.
  - Visual finding (`10_compare_body_slam_mid.png`, frame `043.png`): Original animation already shows defender flat on the mat while the owner's longer `body_slam.json` (4.30s) is still holding defender upside down in mid-air.
- **`german_suplex` extract & check** — **pass** (contact diff noted)
  - Output: `moves/german_suplex.json 44 poses`; `pnpm move:check` printed `ok moves/german_suplex.json`.
  - `git diff --stat moves/german_suplex.json`: `1 file changed, 4289 insertions(+), 5568 deletions(-)`.
  - JSON comparison against `HEAD`:
    - `poses`: `45 → 44`
    - `impact`: `{"pose":"impact","sound":"slam"}` preserved
    - `bridge` and `bridge_last` named keys preserved
    - `contacts`: replaced `left_waistlock,right_waistlock,b_left_peels,b_right_peels,first_landing,bridge_pin` with `attacker_left_hand,attacker_right_hand,defender_left_hand,defender_right_hand` (dropping `first_landing` and `bridge_pin` and renaming the waistlock/peel contacts).
    - `status`: remained `draft`; `results` count remained `1`.
- **`german_suplex --compare`** — **pass** (minor visual notes)
  - Wrote 53 PNGs to `node_modules/.cache/compare`.
  - `11_compare_german_suplex_mid.png` (frame `026.png`): Extracted bridge pose matches the original animation closely (hands, feet, head, arch). Both wrestlers are slightly cropped on the left edge of the compare frame.
  - `12_compare_german_suplex_impact.png` (frame `035.png`): Roll-through matches closely, with a slight ankle/shin pinch on the attacker's right lower leg compared to the original clip; left edge slightly cropped.
- **`german_suplex` strip** — **pass** (timing note)
  - Wrote `node_modules/.cache/german_suplex-hit.png` (`13_strip_german_suplex_hit.png`).
  - Visual finding: `1.13s impact` occurs while the defender is still airborne (actual landing/bridge occurs at `1.20s frame_36`–`1.23s bridge`). Opening, bridge, release, kneel, rise, and recovery to standing end cleanly.

### 4. Playable-Game Gate (390×844)
- **Commands:**
  ```sh
  pnpm build
  node tools/playtest/career.mjs
  ```
- **Output:**
  - `pnpm build`: `dist/bundle.js 7.5mb`, `Done in 430ms` (no diff vs HEAD).
  - `node tools/playtest/career.mjs` (exit `0`, `2m32s`): `ok title`, `ok new-wrestler`, `ok map`, `ok booking`, `ok match-card`, `ok match`, `ok match played, 3 turns`, `ok result`, `ok map-again`. Zero page errors, zero off-screen buttons.
- **Visual inspection of all 8 shots** (7 copied to `docs/evidence/editor-local/14`–`20` to stay within the 20-PNG limit; `tools/playtest/shots/career_03_booking.png` also inspected):
  - `14_career_title.png`: Clean title screen.
  - `15_career_new_wrestler.png`: Real 3D wrestler renders sharply; bottom `Health`/`Stamina` bars are clipped behind the `START MY CAREER` button inside the scrolling panel.
  - `16_career_map.png`: Player wrestler sprite is **not visible** on initial map load (only yellow ring & `PHONE TESTER` label appear); `EXIT TO STREETS` is overlapped by `WPN / GRAB` and thumbstick.
  - `career_03_booking.png` (not copied): Clean modal; minor copy typo `"6 wins, 1 losses"`.
  - `17_career_match_card.png` & `18_career_match.png`: Opposing directions are correct (Phone Tester left facing right, Sorel Orbit of Quarry right facing left), referee and manager crisp, buttons fit cleanly. **Visual defects:** Phone Tester's legs are spread abnormally wide (A-frame/split stance) in contrast to Sorel's crouched stance and Phone Tester's own neutral pose in `15_career_new_wrestler.png`; 3D wrestler renders are noticeably softer/blurrier than the crisp pixel-art referee/manager.
  - `19_career_result.png`: Clean victory card (`Phone Tester pinned Sorel Orbit of Quarry`, `LEAVE THE RING`).
  - `20_career_map_again.png`: Returned to map cleanly with Phone Tester visible (same wide-legged stance); `CHIYO ARAKAKI` red label overlaps `SQUAT RACK (+GRAPPLE)` and the player; `EXIT TO STREETS` still covered by `WPN / GRAB`.
