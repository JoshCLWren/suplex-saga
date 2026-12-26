# Move tree (draft, not built)

See it with pictures: the private claude.ai page "Suplex Saga move tree" (slug `470093f8-1f01-43da-ad97-051865d06a30`). Issue #210.

The owner asked for base animations that other moves inherit, so moves look and play alike. Each base is a class
holding the shared keyframes and rules; a child changes only what makes it different. Edit the **first move named**
in each branch first: the rest follow it.

```
Move
├── Strike          standing, one hit
│   ├── Punch       quick_jabs, haymaker, spinning_backfist
│   ├── ArmStrike   heavy_forearm, iron_forearm, elbow_smash, forearm_to_the_back, european_uppercut, headbutt
│   ├── Chop        knife_edge_chop, blaze_chop
│   └── Kick        big_boot, superkick, body_kick, enzuigiri_kick, low_blow
├── Running         run up, hit, both react
│   ├── Lariat      running_lariat, anvil_lariat, thunder_lariat, irish_whip_clothesline
│   ├── Tackle      spear, flying_shoulder_block, flying_crossbody
│   └── RunningKick dropkick, running_dropkick, volt_dropkick, running_big_boot
├── Grapple         starts from a tie-up
│   ├── Suplex      snap_suplex, cyclone_suplex, fisherman_buster, superplex
│   ├── ArchThrow   german_suplex, storm_dragon_suplex, hyper_dragon, backdrop_driver, northern_lights,
│   │               belly_to_belly, exploder_suplex, gutwrench_throw
│   ├── Slam        body_slam, anvil_press_slam, titan_pile_slam, solar_flare_slam, tilt_a_whirl_slam,
│   │               sidewalk_slam, iron_spinebuster, foundry_buster
│   ├── Powerbomb   blaze_powerbomb, meteor_powerbomb, gravity_bomb, avalanche_driver, iron_coffin
│   └── HeadDrop    ddt_spike, tornado_neckbreaker, apex_cutter, crown_breaker, volt_hurricanrana
├── Ground          on a downed man
│   ├── Drop        elbow_drop, leg_drop, fist_drop, stomp
│   └── Hold        camel_clutch (back), ironjaw_boston_crab, iron_vise_crab, grindstone_leglock,
│                   keystone_ankle_lock, anchor_armbar, undertow_crossface, vortex_clutch,
│                   midnight_sleeper, eclipse_lock
├── Dive            off the top rope: top_rope_splash, frog_splash, starfall_splash, diving_elbow_drop,
│                   moonsault, missile_dropkick, diving_crossbody
├── Weapon          folding_chair, reinforced_steel_chair, sledgehammer, lead_pipe, barbed_wire_bat,
│                   kendo_stick, bamboo_cane, trash_can, trash_can_lid,
│                   2x4_plank
└── One-offs        roll_up, shove_him_off
```

## Before building it

- `src/data/moves/real/` already shares some of this as functions (`vertical`, `crab`, `press`, `chairShot`).
- The editor saves a whole move. A saved move keeps its own copy and will not follow its base until the editor
  learns to save only the differences. That is part of the build.
- Shared rules (cost, who it can hit) belong on the base too.
