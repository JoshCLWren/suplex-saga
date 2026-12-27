# German suplex v3: builder verification (Astra 6.2)

Refs #278. Independent Duet review of v2 (11c46ef4) asked for two fixes.

## Recovery (GIF frames 55–66)

Explicit per-foot arcs carry the feet one at a time, instead of translating both feet on the mat during the rise. Right ankle remains horizontally stationary throughout frames 55–61; the left travels 69.0 cm with peak ankle height 35.2 cm. Left ankle remains stationary throughout frames 61–66; right travels 13.5 cm with peak ankle height 24.3 cm. Both feet then have under 0.5 cm horizontal drift to the end. These are measured from the posed feet proxies in the actual serialized spec. Turn and upper-body support remain sheet-driven. The 18-frame sheet and individual frames 55–66 were visually inspected.

## Stable spec numbers and actual replay

The original 7-place serialized numbers differed across Blender installations. Rounding only the output to four places caused a measured independent builder-vs-replay difference of 1.0456 mm, exceeding the 0.1 mm tolerance. Instead the behind family uses canonical four-decimal arguments for each recorded posing operation as the independent builder executes it, then writes those same arguments. No shared source file or test has changed. This preserves meaningful independent replay rather than rebuilding the entire final action from the generated spec. Local exact-file comparison and independent pose replay now pass at 0.0000 mm (79 frames). Cross-machine reproduction still needs Duet verification.

## Gate (verified Blender 5.3.0)

- Rendered 79 frames and visually inspected the 18-frame sheet.
- Validator: 0 errors, 3 warnings (slight overlap; existing A/B pop warnings, worst 45/39 cm/frame²). Existing approved lockup caps and all rules unchanged.
- Standalone builder replay: equivalent, 0.0000 mm.
- All six pose baselines equivalent; changed only the German suplex baseline; other five restored byte-for-byte.
- 28 rule unit tests pass.
- `GATE PASS (german_suplex): evidence in docs/evidence/blender/german_suplex_v3.gif`

No Codex invocation; no separate numerical Astra review score asserted; no game source changed. pnpm check not rerun for this Blender-only revision (Duet had passed 271 tests on v2). No shared code, original rig, dist or version changes.

Model: gpt-6.2-astra
