# Gym purse and treatment (#955)

[390×844 phone screenshot](phone.png), actual normal title → New Career → Kojiro Sakamoto → start gym lobby, then reload → Continue. Fresh balance $110, shown win +$120, loss −$28, Physio Kit $55, fit to fight/no treatment needed, one kit owned, training free. Same values after reload, no page/HTTP errors, width 390; both purse and treatment visible without scrolling. Browser did not manipulate the save or settle a match.

36 targeted tests pass; settlement tests compare actual game-state win receipt and balance for five manager/salary/known-cheat cases, four loss stakes, old bonus rounding, and injury buy/use/insufficient funds/healthy no-op. Existing career goals, ladder and result copy tests pass. Typecheck, lint and source-size guard pass. Actual browser reaches fresh career and reload; settlement and injuries proven in focused tests, not a new full rendered match. No manager hire, new shop or payout changes.
