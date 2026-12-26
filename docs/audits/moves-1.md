# Move audit 1: moves 1 to 15 (issue #101)

Picture numbers are 1 to 8 in playing order. Checked with average on average, a stock head (black hair on the
attacker, blond on the thrown man). **Not seen on screen:** the pictures here were stacked offline by a small script that
follows `composePair` in `src/systems/pairArt.ts`, so check a fault in the game if it looks odd.

## One fault shared by 10 of these moves: picture 8

The thrown man is cut off flat at the right and bottom. In apex_cutter, avalanche_driver, backdrop_driver,
belly_to_belly, cyclone_suplex and exploder_suplex both men are lying and the attacker is about half the size of the
thrown man; the thrown man's head is also hidden behind him (in cyclone_suplex it floats away instead).

Moves: anvil_press_slam, apex_cutter, avalanche_driver, backdrop_driver, belly_to_belly, body_slam, crown_breaker,
cyclone_suplex, ddt_spike, exploder_suplex.

A script that looks for art touching its cell edge (average build) finds it in 26 of all 45 moves, nearly all in
picture 8. tilt_a_whirl_slam is cut at the sides in pictures 1, 2, 3 and 7. Likely cause, from reading
`scripts/build-pairs.py`: moves with no hand-set entry grow the lying man in picture 8 with `resize_about`, which
pastes into a fixed 768x1024 canvas and clips what no longer fits. That is a build fix for all of them at once.

![picture 8 of the ten moves](moves-1/picture-8-cut-off.jpg)

## Move by move

Worst first to fix: blaze_powerbomb, crown_breaker, backdrop_driver, eclipse_lock, then the floating heads.

### anchor_armbar (minor)

- 1 to 3: the lying man's head stands upright instead of lying on its side.
  ![](moves-1/anchor_armbar-1.jpg)
- 5 and 6: pink and green fringe around the attacker's legs.
  ![](moves-1/anchor_armbar-6.jpg)

### anvil_press_slam

- 2: the thrown man's head floats at the end of the attacker's hand.
  ![](moves-1/anvil_press_slam-2.jpg)
- 8: shared fault above.

### apex_cutter

- 1: the attacker's head is tipped oddly for a man seen from behind (minor).
  ![](moves-1/apex_cutter-1.jpg)
- 4: the thrown man's head is almost fully hidden.
  ![](moves-1/apex_cutter-4.jpg)
- 8: shared fault above.

### avalanche_driver

- 2: the thrown man's head sits off the neck.
  ![](moves-1/avalanche_driver-2.jpg)
- 7: the thrown man's head is almost all hidden, so he reads as headless.
  ![](moves-1/avalanche_driver-7.jpg)
- 8: shared fault above.

### backdrop_driver (hard to read)

- 1: only one body shows. The two men are drawn on top of each other, so the thrown man's head floats in the air.
  ![](moves-1/backdrop_driver-1.jpg)
- 7: the thrown man's head floats up by the boots.
  ![](moves-1/backdrop_driver-7.jpg)
- 8: shared fault above.

### belly_to_belly

- 4: both heads are jammed cheek to cheek.
  ![](moves-1/belly_to_belly-4.jpg)
- 5 and 6: the heads are swapped (blond on the attacker, black on the thrown man).
  ![](moves-1/belly_to_belly-5.jpg)
- 8: shared fault above.

### blaze_powerbomb (worst)

- 1: the thrown man's head hangs at the attacker's hip, below his neck.
  ![](moves-1/blaze_powerbomb-1.jpg)
- 4: the attacker's head is off his neck and the stump shows.
  ![](moves-1/blaze_powerbomb-4.jpg)
- 5: the thrown man is headless and his head is down at the attacker's waist.
  ![](moves-1/blaze_powerbomb-5.jpg)
- 6 and 7: the attacker's head is away from his neck stump.
  ![](moves-1/blaze_powerbomb-6.jpg)
  ![](moves-1/blaze_powerbomb-7.jpg)

### body_slam

- 8: shared fault above. Otherwise it reads well.

### camel_clutch

- No faults found.

### crown_breaker

- 3: stray blunt arm, and the thrown man's head is hidden.
  ![](moves-1/crown_breaker-3.jpg)
- 4: stray blunt arm raised over the head.
  ![](moves-1/crown_breaker-4.jpg)
- 7: both men are headless and both heads are piled at the bottom.
  ![](moves-1/crown_breaker-7.jpg)
- 8: shared fault above.

### cyclone_suplex

- 7: a detached arm and shoulder lie at the bottom.
  ![](moves-1/cyclone_suplex-7.jpg)
- 8: the blond head floats far from the body, on top of the shared fault.
  ![](moves-1/cyclone_suplex-8.jpg)

### ddt_spike

- 6 and 7: the blond head floats by the attacker's boot.
  ![](moves-1/ddt_spike-6.jpg)
- 8: the blond head floats high above, on top of the shared fault.
  ![](moves-1/ddt_spike-8.jpg)

### eclipse_lock

- 1: a stray stump over the thrown man's face and a stray arm piece above the attacker's head.
  ![](moves-1/eclipse_lock-1.jpg)
- 5: two detached arm pieces float above the pair.
  ![](moves-1/eclipse_lock-5.jpg)

### exploder_suplex

- 7: the thrown man's head is upright on a lying body.
  ![](moves-1/exploder_suplex-7.jpg)
- 8: shared fault above.

### fisherman_buster

- 6: a stray pink forearm lump. 7: the thrown man's head is mostly hidden. The rest reads well.
  ![](moves-1/fisherman_buster-6.jpg)
