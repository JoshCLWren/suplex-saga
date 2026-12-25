# Vertical suplex art

## Vertical suplex, six stages (December 25, 2026): this works

`uv run scripts/build-guide.py` draws stick-figure guides with fixed limb lengths, both men of a move in one shared
space (`docs/guides/`). Attach `vertical_suplex_1.png` and `_2.png` to the order in Pillowfort (the + button) and send
`docs/guides/vertical_suplex_order.txt`. Gemini paints over them closely enough that the guide's own positions place
the two men: `painted.ts` has `snap_suplex`, held pose by pose (`e: 'snap'`). Average build only; other builds play
the move as before. Use the same method for the next move. The order below is the older one it replaces.

Owner's direction (December 24, 2026): paint the base moves properly, family by family, with a few spare parts later
for ad hoc poses. Suplexes first. This order replaces the full puppet in `puppet-parts.md`. Beats: lock, lift, hang,
crash. The vertical suplex is the base for snap, cyclone, fisherman and superplex. Average build first.

Order in Pillowfort as one line (see the `order-art` skill):

```
ART ONLY: do not change any game code, scenes, menus, data or existing assets. Paint two new sheets in exactly the style, character, scale, colours and cell layout of assets/sprites/parts/german_average.png and assets/sprites/parts/german_layers.png: 3072x1536, 4x2 cells of 768, flat #FF00FF behind, one headless male body per cell with a clean neck stump, seen from the side, attacker facing right and opponent facing left, feet of standing poses on the same line. Sheet 1 is assets/sprites/parts/vertical_average.png, a classic wrestling vertical suplex. Top row is the attacker alone: cell 1 front facelock, knees bent, near arm curled round an opponent's neck that is not painted, far hand gripping the opponent's waistband; cell 2 lifting, driving up from the knees, back straightening, same arm positions; cell 3 standing tall and straight, holding the opponent upside down overhead, arms in the same holds reaching up; cell 4 lying flat on his back after the fall. Bottom row is the opponent alone, matching the same four moments: cell 5 bent forward at the waist, head low to be held under an arm, one arm over the attacker's shoulder; cell 6 feet off the floor, body rising, halfway to upside down; cell 7 completely upside down, body dead straight and vertical, toes pointing at the ceiling, neck stump at the bottom; cell 8 lying flat on his back after the fall, head end to the right. Sheet 2 is assets/sprites/parts/vertical_layers.png: top row repeats the four attacker poses of sheet 1 with the near arm removed and the torso behind it painted whole; bottom row is only that near arm for each pose, in the same position and size within its cell.
```
