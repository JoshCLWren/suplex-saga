# Reface after a real turned-away recovery

At 390×844, using the actual Kojiro Sakamoto/Preecha Rattanakul models and ordinary gym singles, the probe arranged a legal standing exchange with rival stamina zero. It selected Body Kick through the player menu and controlled only its initial miss roll; subsequent rolls use a nonconstant seeded RNG. No pose/animation authoring or production state overrides.

- Real missed Body Kick (saved proof: `body-kick-miss.png`) displays TURNED and preserves the away-facing pose. Kojiro's sprite flip is true at x 123.940, y 538.701; Preecha is x 263.376, same depth.
- Actual recovered turn (saved proof: `recovered.png`) returns Kojiro to standing with flip false, facing his opponent; both x/y and model unit scale 1.6150358854 remain exactly unchanged. The legal forward-action menu is usable again.
- [Receipt](receipt.json) reports zero page/HTTP errors in the nonconstant seeded run. The earlier constant-zero stress harness triggered duplicate Phaser-generated Text texture UUIDs; reproduced stack is Phaser 4.2.1 Text constructor → makeBalloon → rival taunt. It is a test RNG artifact, not a facing failure.
- The targeted source tests exercise both physical side placements and preserve the authored facing before successful recovery. No new attack, velocity system, pose or cost changes. Current `pnpm check` 1,447 tests/256 files passed.

Cutter remains Draft and no eligibility was overridden. The Ready German Suplex remains a behind-only attack.

The two visual proof frames are saved separately in Josh's Library; disposable image files are not tracked by this repository. The textual numeric receipt stays here.
