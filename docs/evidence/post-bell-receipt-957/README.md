# Live post-bell conduct receipt (#957)

The existing repeated post-bell attack logic and settled match accounting are untouched. The same cumulative landed moments now appear immediately in the action panel. The actual current payout multiplier is compared with the completed bout's recorded penalty; unchanged penalties are not announced as new. Wide viewports lay out the five existing choices in one row.

Proof: prior actual native Preecha/Haoran post-bell match from #1036 (controlled legal setup, actual ordinary Camel Clutch pass-out and subsequent Stomp and Elbow Drop). Settled W 1, cash $230, world matches 41; after both actual contacts unchanged. Tank 74 → 70 → 62, Heel 0 → 6 → 12, popularity 22 → 16 → 10, Rule Breaker XP 0 → 1 → 2. Existing native proof was persisted and reloaded. In this branch, replayed those actual measured records through the current renderBattleUI and CSS with the current main status strings. New independent native rerun failed before fighters finished loading on phone, and desktop controlled pin did not win; no new native post-bell match claim.

Actual UI replay:
- 390×844, three states: warning, `1 hit · +6 Heel · −6 Pop`, `2 hits · +12 Heel · −12 Pop · future pay −10%`. All five buttons inside panel, y736–828, no horizontal or vertical scroll (370/370 and 249/249 px).
- 1024×600: same three states, one row of five 46.59px-high buttons at y536.41–583; no horizontal or vertical scroll (756/756 and 178/178 px).
- Zero JS errors. Focused existing postBell and new receipt tests passed. No added runtime image.
