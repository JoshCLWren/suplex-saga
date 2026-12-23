# Suplex Saga

A single-player, 16-bit pro-wrestling JRPG for the browser. Create a wrestler, build a stable, and try to hold it together long enough to win a championship.

## Features

- **Stable building:** recruit with cash, items, a good fight or a promise. Break a promise and that wrestler can turn on you.
- **Turn-based matches:** singles, tag, trios, handicap, steel cage, hardcore, a 10-man Battle Royal and a 20-man Gauntlet, with holds, dives, weapons, pin saves and team moves.
- **Twelve wrestling styles** with strengths, weaknesses and immunities.
- **A living city:** a dojo, arena, streets, jail, bank and grocery store, where rival stables roam and fight each other.
- **Training:** heavy bag, squat rack and ring drills, with stablemates as spotters.
- **Match ratings:** every match gets one to five stars for being close, varied and loud.
- **Reputation and belts:** separate Face and Heel meters, managers, title shots and defenses.

## Controls

| Action | Keyboard | Touch |
| --- | --- | --- |
| Move | WASD or arrow keys | Thumbstick (touch anywhere in the lower left), or tap the floor |
| Interact or confirm | Z, Enter or Space | Tap |
| Back or close menu | X or Esc | Tap the menu's close button |
| Punch, kick, weapon (city) | J, K, L | On-screen buttons |
| Choose a match command | WASD or arrows, then Z, Enter or Space | Tap |
| Heavy bag, left and right (punch as the bag comes back) | A and D, or left and right arrows | On-screen buttons |
| Squat rack, three lanes | A, S, D, or left, down, right arrows | On-screen buttons |

## Known gaps

- Injuries from a match are not carried into the next one.
- Cops do not chase you after a jailbreak.

## Getting Started

Requires Node.js 22 or later and [pnpm](https://pnpm.io/).

```sh
pnpm install
pnpm dev
```

Open <http://127.0.0.1:8000>. Phaser loads from a CDN, so you need a network connection.

## Development

- `pnpm check` runs the typecheck and tests.
- `pnpm build` writes `dist/bundle.js`.
- [AGENTS.md](./AGENTS.md) covers the code layout and project rules.
- [HANDOFF.md](./HANDOFF.md) says what is in progress and what comes next.
- [game-design.md](./game-design.md) describes the intended game.

## Contributing

Contributions are welcome. Before submitting a change:

1. Fork the repository and create a focused feature or fix branch.
2. Keep changes consistent with the project's established coding style.
3. Add or update tests for gameplay behavior when applicable.
4. Open a pull request that clearly describes the change and how to test it.

## License

License information has not been provided. Add a license file and update this section before distributing the game.
