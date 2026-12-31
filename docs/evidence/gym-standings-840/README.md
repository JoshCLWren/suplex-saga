# Read-only first-gym singles standings (#840)

Base main `20bd517f0776de8ee8e5c379d8e69232b78a3c99`. Native Sol authored. A compact collapsed native disclosure shows actual player place and existing rank points; open to see actual current single-wrestler names, record and points. The shared existing legacy rank list is filtered by exactly current gym-bookable model identity (not temporary hospital availability) and recalculated for competition ranks: equal points share one place, next rank skips the tie. Deferred candidate/NPCs are not ranked, no duplicated persisted data, rewards, title access, booking change, artificial progression or new asset requests. The underlying ranking points and legacy view are unchanged.

Five focused actual-state/UI tests: truthful starting ties, higher-point deferred model and reserved NPC exclusion (legacy ranking list unchanged), real win and two losses change points/places/records, exact serialized restore, ties skip occupied places, real disclosure rendering read-only. Existing gym goals/drills/treatment tests remain green; complete 1,173 tests /211 suites, type/lint/400-line guard/build/changed format.

## Actual 390×844 match

Local actual minified game, source-quality Kojiro/Tane/Darius, seeded standard RNG but no forced outcomes/states/damage/speed. Ordinary first gym, collapsed summary shows Tied #1/950 points; open real native disclosure shows ten current bookable fighters all at T-1, 950 points, 0–0; no deferred Esteban or NPC. The native disclosure opens/closes and no new request occurs upon either before/after opening. The phone view fits all ten rows in one expanded table.

After closing table, one legal $16 drill and ordinary Tane booking; five actual legal Body Slam exchanges, natural Tane pin defeat $32 and normal gym return $94/0W1L. Table is collapsed again, summary #10/905 points. Open real table: Tane 1–0/995 points #1, remaining eight 0–0/950 all T-2, Kojiro 0–1/905 #10. No page/HTTP errors, only the two selected full-source GLB transfers. This is a complete game match, not a physical device benchmark.

Separate short genuine fresh-career reload and Continue verifies the entire initial ten-row table and collapsed default across actual browser reload, then opens again; no GLB requests or errors. Post-settlement old save reload is separately exercised through actual settlement and saved-state reconstruction in deterministic test; not a second browser match.

[Actual screenshot sequence](actual-phone.jpg) · [Full match raw receipt](actual-match.json) · [Fresh Continue raw receipt](actual-reload.json) · [Match harness](phone-proof.mjs) · [Reload harness](reload-proof.mjs). From current checkout after `node scripts/build.mjs` run `node docs/evidence/gym-standings-840/phone-proof.mjs after` and `node docs/evidence/gym-standings-840/reload-proof.mjs` with local Chromium path via CHROMIUM_PATH. Independent review and hosted CI required; no deployment by author.
