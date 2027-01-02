# Collision gate receipts (Jan 1 2027)

Text only. Regenerate with the commands below; each run takes a few minutes and both castings are included.

```sh
pnpm move:preflight --gate tests/fixtures/preflight/camel_clutch.json --json out/camel.json             # exit 1: blocked
pnpm move:preflight --gate tests/fixtures/preflight/preflight_control_resting.json --json out/ctl.json  # exit 0: pass
```

- `camel_clutch_1055.gate.json`: the rejected Camel Clutch (#1055, file at commit 5a76e147, unchanged). **Blocked in both castings.** Kojiro on Tane: 86 penetration failures, 3 floor, 20 support. Tane on Kojiro: 72, 3, 17. Deepest unintended crossings 3.9 to 4.6 cm (right thigh with hips, right foot with thigh, torso with torso); the declared contacts `seat` (hips to torso, up to 2.4 cm) and `chin_left` / `chin_right` (hands to head, about 1.3 to 1.4 cm) penetrate and are reported as declared contact. Slimmed: the deepest 25 penetration failures and the first 25 other blockers per casting, with full counts and coverage.
- `preflight_control_resting.gate.json`: the clean control, a standing attacker beside a downed defender on the mat. **Pass in both castings**: penetration, floor and resting support measured, no blocker. Full report.

Depth is a lower bound (deepest vertex inside the other mesh). The gate judges only new or changed move files; none of the shipped moves was changed or judged.
