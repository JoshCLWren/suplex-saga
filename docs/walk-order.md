# Walk cycle art

Before 0.41.0 there was no alternating walk: `POSE.WALK_2` (frame 2) is a punching lunge.
Owner (December 24, 2026): paint it; no stopgap. Paste into Pillowfort:

```
ART ONLY: do not change any game code, scenes, menus, data or existing assets. Paint two new sheets of a side-view walk cycle in exactly the style, scale, colours and cell layout of assets/sprites/parts/body_average.png (the walking pose in its second cell is the look to match): 3072x1536, 4x2 cells of 768, flat #FF00FF behind, one headless male body per cell with a clean neck stump, red trunks, boots and wrist tape as in the existing sheets, every body facing right, upright and relaxed, supporting foot on the same ground line in every cell, body centred in its cell. No punching, reaching or fighting stance: arms hang loose and swing opposite to the legs. Each row is one man's four steps in order, looping: cell 1 RIGHT leg forward with the heel touching down, left leg behind, left arm forward; cell 2 standing over the right leg, left foot lifted and passing beside it; cell 3 LEFT leg forward with the heel touching down, right leg behind, right arm forward; cell 4 standing over the left leg, right foot lifted and passing beside it. Cells 1 and 3 must clearly show different legs in front. Sheet 1 is assets/sprites/parts/walk_lean_average.png: top row the lean body of body_lean.png, bottom row the average body of body_average.png. Sheet 2 is assets/sprites/parts/walk_heavy_giant.png: top row the heavyweight body of body_heavyweight.png, bottom row the giant body of body_giant.png.
```

Arrived and wired in (0.41.0): `walk_*.png`, `walk_cells` in `build-doll.py`, `POSE.CYCLE` and `walkFrame()` in
`paperDoll.ts`. Clothed staff have no walk painted (they alternate a step and feet together), and `run` still flips
between the step and the punch.
