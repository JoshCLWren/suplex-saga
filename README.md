# Suplex Saga

A single-player, 16-bit pro-wrestling JRPG for the browser. Draft one of 64 wrestlers, build a stable, and try to hold it together long enough to win a championship.

## Features

- **Stable building:** recruit with cash, items, a good fight or a promise. Break a promise and that wrestler can turn on you.
- **Turn-based matches:** singles, tag, trios, handicap, steel cage, hardcore and a 20-wrestler Battle Royal, with timed signature holds, pin saves and team moves.
- **Twelve wrestling styles** with strengths, weaknesses and immunities.
- **A living city:** a dojo, arena, streets, jail, bank and grocery store, where rival stables roam and fight each other.
- **Training:** heavy bag, squat rack and ring drills, with stablemates as spotters.
- **Reputation and belts:** separate Face and Heel meters, managers, title shots and defenses.

## Controls

| Action | Keyboard | Touch |
| --- | --- | --- |
| Move | WASD or arrow keys | On-screen D-pad, or tap the floor |
| Interact or confirm | Z, Enter or Space | Tap |
| Back or close menu | X or Esc | Tap the menu's close button |
| Punch, kick, weapon (city) | J, K, L | On-screen buttons |
| Choose a match command | WASD or arrows, then Z, Enter or Space | Tap |
| Stop the timing bar | Z, Enter or Space | Tap |
| Heavy bag, left and right | A and D, or left and right arrows | On-screen buttons |
| Squat rack, three lanes | A, S, D, or left, down, right arrows | On-screen buttons |

## Known issues in V11

- In phone portrait, wrestlers stand off-screen during matches. Use landscape or desktop.
- Losing a jailbreak riot as a promise expires can leave you stuck on the betrayal screen.
- Some promises can become impossible to keep but still count down to a betrayal.

The [V11 build check](./game-design.md#11--v11-build-check) has the full list.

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
- [game-design.md](./game-design.md) describes the intended game.

## Contributing

Contributions are welcome. Before submitting a change:

1. Fork the repository and create a focused feature or fix branch.
2. Keep changes consistent with the project's established coding style.
3. Add or update tests for gameplay behavior when applicable.
4. Open a pull request that clearly describes the change and how to test it.

## License

License information has not been provided. Add a license file and update this section before distributing the game.
