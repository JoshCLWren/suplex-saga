# Plan: week of December 27

> **Moves and the look here are out of date.** Moves are now move files (`plan-move-editor.md`, #622), the game is
> 3D only, and no Blender or paint-over move work is started.

The owner has used half the week's Claude allowance with 5 days left, and gets a fresh OpenAI allowance every day.
So most work moves to Codex; Claude does only what is hard. Decisions are in `docs/decisions.md`.

## Who does what

| Who          | Model                                                     | Does                                                                                             | Issues               |
| ------------ | --------------------------------------------------------- | ------------------------------------------------------------------------------------------------ | -------------------- |
| Astra        | `gpt-6.3-astra`, low effort, read-only                    | move sheets and reviews of frame sheets, asked in Dot; `tools/agents/astra.sh` for very hard 3D problems                                | label `astra`        |
| Implementers | `gpt-6.2-sol` (owner pick; switch if it cannot pass the gate) | one move per issue in an existing family, basics, sheets into numbers; must pass `check_move.sh` | label `blender-move` |
| Local Codex  | `gpt-6.3-astra`, low, `codex exec` started by main          | shared code, new family builders, validator, hard 3D (owner, Dec 27: not Claude, not Dot) | label `lane:shared`  |

Start a Codex worker on one issue:

```sh
codex exec -m gpt-6.2-sol -c model_reasoning_effort=medium --sandbox workspace-write -C <worktree> --add-dir <repo>/.git \
  "Read AGENTS.md and docs/agents/build-a-move.md, then do issue #<n> (gh issue view <n>). Stop and comment on the issue if it needs shared code."
```

## The look: paint over 3D (owner, Dec 27)

3D Blender poses each move and the validator proves it physically right; OpenAI image generation (Codex,
`image_generation`) repaints each key pose in the game's 2D style; the game plays the painted poses the way it plays
`ddt_spike` (`src/data/moves/painted.ts`), with positions, timing and neck points taken from the 3D scene. Proof:
one body-slam carry frame painted well on the first try. Nothing in the game turns 3D.

Painting a key pose: `tools/agents/paint_pose.sh <pose3d.png> <out.png> [previous_painted.png]` (style reference
`tools/agents/paint_style.png`).

## Order

1. **Now, Claude:** the paint-over pipeline (#273), neck and hand points from the bones (#274), playing the moves in
   matches (#275). First move: the body slam, once its tilt-a-whirl look is fixed (#285).
2. **In parallel, Codex:** Astra writes every missing sheet (#270). Implementers fix the slam (#285) and build the
   four arm strikes (#266-#269). The basics (#271) are only needed as poses to paint, if at all.
3. **As Claude finishes each family builder** (#276 kicks, #277 running, #278 from behind, #279 holds, #280 top rope,
   #281 weapons; #258 forearm, #261 elbow drop), file one `blender-move` issue per member of that family for Codex.

## Families and members (90 moves; 5 built)

- Strikes (17): quick_jabs ✓, knife_edge_chop ✓, heavy_forearm (#258), blaze_chop (#266), elbow_smash (#267),
  european_uppercut (#268), haymaker (#269), iron_forearm, spinning_backfist; kicks and headbutt after #276: headbutt,
  body_kick, big_boot, superkick, dropkick, volt_dropkick, enzuigiri_kick, low_blow
- Grapples (25): snap_suplex ✓, body_slam ✓, northern_lights, fisherman_buster, cyclone_suplex, belly_to_belly,
  exploder_suplex, gutwrench_throw, sidewalk_slam, anvil_press_slam, titan_pile_slam, solar_flare_slam,
  tilt_a_whirl_slam, iron_spinebuster, foundry_buster, ddt_spike, tornado_neckbreaker, apex_cutter, crown_breaker,
  volt_hurricanrana, blaze_powerbomb, meteor_powerbomb, gravity_bomb, avalanche_driver, iron_coffin
  (vertical_suplex ✓ is built as the suplex family's second member)
- From behind (6, #278): forearm_to_the_back, german_suplex, storm_dragon_suplex, backdrop_driver, hyper_dragon, roll_up
- On the ground (4): elbow_drop (#261), stomp, leg_drop, fist_drop
- Holds (10, #279): camel_clutch, ironjaw_boston_crab, iron_vise_crab, anchor_armbar, keystone_ankle_lock,
  grindstone_leglock, undertow_crossface, vortex_clutch, midnight_sleeper, eclipse_lock
- Running (9, #277): irish_whip_clothesline, running_lariat, anvil_lariat, thunder_lariat, running_dropkick,
  flying_shoulder_block, spear, flying_crossbody, running_big_boot
- Top rope (9, #280): diving_elbow_drop, top_rope_splash, moonsault, frog_splash, starfall_splash, missile_dropkick,
  diving_crossbody, shove_him_off, superplex
- Weapons (10, #281): folding_chair, reinforced_steel_chair, kendo_stick, bamboo_cane, lead_pipe, 2x4_plank,
  barbed_wire_bat, sledgehammer, trash_can, trash_can_lid

Grapples beyond the built three need Claude to say which family builder each belongs to (suplex, slam, or new:
DDT/neckbreaker, powerbomb, spinebuster); that list is filed per family as the builders land.

## Progress page

When a move ships, add it to the owner's progress page (`tools/progress-page/README.md`).

## Guardrails for cheaper models

- `tools/blender/check_move.sh` is the gate; a PR without `GATE PASS` in its body is not merged.
- Shared code is off limits to implementers (see the runbook); `equivalence.sh` catches changes to other moves.
- The owner judges every GIF; decisions go in `docs/decisions.md`.
