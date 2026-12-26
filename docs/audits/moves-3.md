# Move audit 3: moves 31 to 45 (issue #103)

Picture numbers are 1 to 8 in playing order. Checked with average on average, a stock head (black hair on the
attacker, blond on the thrown man). **Not seen on screen:** the pictures here were stacked offline by a small script that
follows `composePair` in `src/systems/pairArt.ts`, so check a fault in the game if it looks odd.

**Checked before 0.64.0.** The head stopgap in 0.64.0 and the rebuild in #118 change these packs, so some faults below
may already be gone. Check against the current build before fixing one.

## Some moves stand the men below the mat (also affects audits 1 and 2)

In five moves the standing men's feet are drawn under the line the game stands them on. Sink, as a share of a
standing man's height: volt_hurricanrana 36%, flying_shoulder_block 16%, anchor_armbar 14%, apex_cutter 11%,
tornado_neckbreaker 11%. undertow_crossface sinks a little too (about 10% in pictures 2 to 4).

![picture 1 of the five moves, mat line in yellow](moves-3/below-the-mat.jpg)

Cause: `scripts/build-pairs.py` takes `floor` as the middle of the attacker's lowest painted pixel in pictures 1
to 4. When the attacker is off the mat or kneeling in two of those, the line lands above the feet. The painted
feet are at about 970 to 980, and these moves store 764 to 929. The fix is to set `floor` from the standing feet:
a change to the numbers only, with no art rebuild.

Audits 1 and 2 missed this. The top rope moves are left out on purpose, since the men start off the mat there.

## Picture 8 is cut off in 7 of these moves

The same fault as in audits 1 and 2: the thrown man is cut off flat at the right and bottom.

Moves: running_lariat, shove_him_off, sidewalk_slam, solar_flare_slam, superplex, titan_pile_slam,
tornado_neckbreaker.

![picture 8 of the seven moves](moves-3/picture-8-cut-off.jpg)

## Move by move

Worst first to fix: undertow_crossface, vortex_clutch, volt_hurricanrana, tilt_a_whirl_slam, running_lariat.

### northern_lights

- 1: both heads are off their necks and the stumps show.
  ![](moves-3/northern_lights-1.jpg)

### roll_up (minor)

- 3: the thrown man's head is tipped over sideways.
  ![](moves-3/roll_up-3.jpg)

### running_lariat

- 5: the attacker's neck is a bare stump and the head floats beside it.
  ![](moves-3/running_lariat-5.jpg)
- 6: the thrown man is upside down but the head stays upright, hanging under the neck.
  ![](moves-3/running_lariat-6.jpg)
- 8: shared fault above.

### shove_him_off

- 2: the attacker has extra forearms and hands.
  ![](moves-3/shove_him_off-2.jpg)
- 8: shared fault above.

### sidewalk_slam (minor)

- 5: the thrown man's head is tipped off the line of the neck.
  ![](moves-3/sidewalk_slam-5.jpg)
- 8: shared fault above.

### snap_suplex

- 4: a bare stump shows under the blond head.
  ![](moves-3/snap_suplex-4.jpg)

### solar_flare_slam

- 8: shared fault above. Otherwise it reads well.

### storm_dragon_suplex

- 6: the thrown man's head hangs apart from the body, upright.
  ![](moves-3/storm_dragon_suplex-6.jpg)
- 7: the blond head sits on top of the thrown man's own body.
  ![](moves-3/storm_dragon_suplex-7.jpg)

### superplex

- 1 and 2: the attacker's boots have a pink edge left over from the cut-out.
  ![](moves-3/superplex-1.jpg)
- 7: the thrown man's head floats on top of a boot.
  ![](moves-3/superplex-7.jpg)
- 8: shared fault above.

### tilt_a_whirl_slam

- 1 to 3: the thrown man is cut off at the picture edge as they run in, and stray pieces show on the far side.
  ![](moves-3/tilt_a_whirl_slam-2.jpg)
- 4: the attacker's head is off the neck.
  ![](moves-3/tilt_a_whirl_slam-4.jpg)
- 5: the thrown man's head hangs apart, below the body.
  ![](moves-3/tilt_a_whirl_slam-5.jpg)

### titan_pile_slam

- 5: a bare neck stump shows under the attacker's head.
  ![](moves-3/titan_pile_slam-5.jpg)
- 8: shared fault above.

### tornado_neckbreaker

- 1 to 8: below the mat, see above.
- 6: the thrown man's boot is cut off at the right.
- 8: shared fault above.

### undertow_crossface (worst)

- 1: a detached arm floats above the attacker.
  ![](moves-3/undertow_crossface-1.jpg)
- 5 and 6: both heads float free, the necks are bare stumps and arm pieces hang in the air.
  ![](moves-3/undertow_crossface-5.jpg)
  ![](moves-3/undertow_crossface-6.jpg)

### volt_hurricanrana

- 1 to 8: far below the mat, see above.
- 1: the thrown man's head is off the neck.
  ![](moves-3/volt_hurricanrana-1.jpg)

### vortex_clutch

- 2 to 4: an extra arm comes out at the thrown man's hip.
  ![](moves-3/vortex_clutch-2.jpg)
- 7 and 8: a detached arm lies below the pair.
  ![](moves-3/vortex_clutch-7.jpg)
