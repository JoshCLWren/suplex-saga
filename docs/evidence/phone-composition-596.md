# First-gym phone match composition (issue 596)

Dot assignment, muse. Narrow visual/layout only: no moves, mechanics, ring
projection, mat bounds, floor/pose coordinates, referee, or world changes.

## What was wrong at 390×844 (main f7643f8)

- Command panel 321px tall (38dvh), 2-column grid, 8 of 9 menu entries on
  page 1 with a "More moves" page for the rest.
- Ring zoomed 1.45×, but the placement width budget capped the athletes at
  about 142px against the 174px painted-man height the ring is drawn for
  (measured visible heights in the before run: Kojiro 153px, Tane 163px;
  per-booking height scale varies a little between runs).
- Substantial unused dark gym wall above the ring while the men looked small.

## Change

- Portrait command panel: `clamp(228px, 30dvh, 262px)` (253px at 844 tall),
  3-column grid, 44px minimum touch targets, tighter head. All 9 menu
  entries fit on one page; the panel height is still fixed per screen size,
  so the mat never slides mid-match.
- Portrait ring zoom 1.45 → 1.58 (same aligned projection and layers).
- Portrait singles placement width budget 290 → 225 divisor, so the
  painted-man height governs: measured Kojiro 189px, Tane 216px standing.
  Tag/trios/brawl budgets and landscape/desktop layout are untouched.

## Actual game proof

Ordinary title → new game (Kojiro Sakamoto) → gym booking vs Tane Whakatau,
Darius refereeing, headless Chromium (SwiftShader, Phaser/Three routed to
local node_modules). Quick Jab played from the actual menu. For the pin, a
bounded fixture set Tane down at low HP and the actual PIN HIM entry was
pressed through the referee's count to victory; that fixture is the only
non-natural step and is the same in both runs. Zero page errors both runs.

Before: [booking](./phone-composition-596-before-phone-booking.png),
[standing](./phone-composition-596-before-phone-standing.png),
[Quick Jab](./phone-composition-596-before-phone-fight.png),
[counted pin](./phone-composition-596-before-phone-pin.png).
Panel top 515, height 321, 2 columns; ring box x 19.7–370.3, y 437.2–499;
both feet y 477 inside the box.

After: [booking](./phone-composition-596-after-phone-booking.png),
[standing](./phone-composition-596-after-phone-standing.png),
[Quick Jab](./phone-composition-596-after-phone-fight.png),
[counted pin, "ONE! TWO!"](./phone-composition-596-after-phone-pin.png).
Panel top 583, height 253, 3 columns, 44px buttons, all 9 entries visible;
ring box x 8–382, y 495.1–566; both feet y 540 on the mat, full bodies and
Darius visible standing, and in the widened pin framing the cover and the
kneeling referee are on the canvas with the whole ring in view.

No-regression checks after: [844×390 standing](./phone-composition-596-after-land-standing.png)
(panel 134px, 4 columns, unchanged landscape rules) and
[1280×800 standing](./phone-composition-596-after-desk-standing.png)
(panel 210px, 4 columns, unchanged desktop rules). Actual phone hardware
remains unverified.
