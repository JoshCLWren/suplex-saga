# Agentastic: the three extracted moves that look least like their names (December 29)

Branch: `dot/local-agentastic-1229-1401`. Read-only review: no source or move data was changed, and
`moves/body_slam.json` was not touched. The `pnpm move:strip` helper starts its own one-shot local HTTP server and
stops it (and Chrome) before exiting, so nothing was left running.

## What I did

- Rendered every `moves/*.json` file that has pose data with `pnpm move:strip <id>` (default `hit` outcome, the
  real roster models in `assets/3d/packs/`); the strips are in `node_modules/.cache/<id>-hit.png`.
- The 19 moves listed as extracted in `docs/extraction-results.md` are the eligible pool; the other stripped moves
  (`leg_drop`, `running_big_boot`, `sidewalk_slam`, `stomp`, `superkick`) are not clip-extracted, and 68 files are
  empty drafts with no results. Strips were read one by one, and the weak strikes were zoomed on the impact cell.
- Checked each strip against the move's displayed name. Most extracted clips read as their names: `anvil_press_slam`
  lifts overhead and drops, `belly_to_belly`, `exploder_suplex`, `german_suplex`, `snap_suplex` and
  `vertical_suplex` flip their man, `titan_pile_slam` turns him upside down and sits out, `camel_clutch` sits on
  the back and reaches the chin, `european_uppercut` puts the arm under the jaw and snaps the head back, `haymaker`
  winds up before the swing, `superkick`/`big_boot`/`running_big_boot`/`running_lariat` land their kicks and
  clothesline, `top_rope_splash` jumps and comes down flat.

## The three that look least like their names

1. **`blaze_chop` — "Snap Chop"** (`node_modules/.cache/blaze_chop-hit.png`). The whole 1.0 s clip is two men standing
   toe to toe. The attacker merely lays a forearm/palm on the defender's chest (`0.37s impact`, `0.40s chop_end`) and
   pulls it back; there is no raised hand, no chopping arc, and no snap — the defender's arms stay down and the body
   does not reel. Frames 0.00–0.30s and 0.50–1.00s are effectively the same standing pose.
2. **`knife_edge_chop` — "Knife-Edge Chop"** (`node_modules/.cache/knife_edge_chop-hit.png`). Same problem: a small
   straight reach so the hand rests on the chest at `0.50s impact` / `0.53s chop_end`, with only a slight lean from
   the defender afterwards (`0.60–0.80s`). No edge-of-hand pose, no wind-up, no snap recoil; the read is a hand
   placed on the chest.
3. **`quick_jabs` — "Quick Jabs"** (`node_modules/.cache/quick_jabs-hit.png`). Despite the plural name there is one
   short thrust at `0.17s jab_start` → `0.20s impact` → `0.23s jab_end`; the attacker's other hand never punches and
   the defender's reaction is a slight head tilt (`0.30s`). The remaining 0.5 s is both men standing. It reads as a
   single poke, not a flurry of jabs.

Close runners-up (kept out of the three): `elbow_smash` reads as a shoulder/chest bump with the elbow folded out of
sight, and `iron_forearm` puts a bent arm up to the defender's head before he stumbles back — both weak but closer
to their names than the three above.

## Note

These are visual-read observations from the strips only, not a claim that the extractor is wrong: the side-by-side
clip comparisons in `docs/extraction-results.md` say the poses match the source clips. Either the source clips are
subtle or the name expects more than the clip shows.
