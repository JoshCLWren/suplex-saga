---
name: order-art
description: Order new painted art for Suplex Saga from Gemini in Pillowfort, collect it, and cut it into game layers. Use when the game needs any new picture, pose, room, prop or face.
---

# Order art

Gemini paints and Claude writes the code. Never draw characters or scenery in code.

## 1. Order it

Claude does this itself and does not ask first (owner, December 25). In the owner's Firefox with xdotool, check the
active window is the Pillowfort tab before every click or keystroke, and paste the order from the clipboard.

1. In the owner's signed-in Firefox (or Chrome, if its extension connects), open
   https://labs.google.com/pillowfort/game/a14a29ab-7349-4d44-bdf7-773283629c8e
2. Take a screenshot, click the star button at the bottom centre, and type the order on one line (a line break may send it).
3. Take a screenshot, then click the arrow to send. **While Gemini works, that same button is Stop.** An order takes
   a while, so do other work and check back.

What makes an order come back right:

- Start with "ART ONLY: do not change any game code, scenes, menus, data or existing assets."
- Name existing files to match, such as `assets/backgrounds/arena_warehouse.png`.
- Give each file's name, folder and pixel size.
- For places: give positions as percent from the left and top. Say no people, no lettering, floor clear.
- For sheets: 3072x1536, 4x2 cells of 768, flat `#FF00FF` behind, feet on the same line in every cell, one body per
  cell. List all 8 cells in order. Order each pose for all four bodies: lean, average, heavyweight, giant.
- All wrestlers, managers and referees are men. No real wrestlers' names or likenesses.

## 2. Collect it

Share, then Download project (.zip). It lands in `~/Downloads`. The owner has approved this download.
**Never press Publish, Update or Unpublish.** Copy only the new files. The zip's game code is older than this repo.
Look at every picture before using it. Close the tab afterward.

## 3. Cut it

- Sheets go in `assets/sprites/parts/`. Run `uv run scripts/build-doll.py` (about a minute, so in the background).
  Pose numbers are in `POSE` in `src/systems/paperDoll.ts`.
- Rings go in `assets/backgrounds/`. Paint the ring bare plus its ropes, then run `uv run scripts/build-ropes.py`.
- Commit both the sheets and the cut layers. Check a cut by viewing it on a magenta background.
