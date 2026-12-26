# Move audit 2: moves 16 to 30 (issue #102)

Picture numbers are 1 to 8 in playing order. Checked with average on average, a stock head (black hair on the
attacker, blond on the thrown man). **Not seen on screen:** the pictures here were stacked offline by a small script that
follows `composePair` in `src/systems/pairArt.ts`, so check a fault in the game if it looks odd.

## Picture 8 is cut off in 8 of these moves

The same fault as in audit 1: the thrown man is cut off flat at the right and bottom. In foundry_buster and
gravity_bomb the attacker is also lying, about half the thrown man's size, with the thrown man's head behind him.
iron_spinebuster also shows a second piece of torso under the thrown man.

Moves: flying_shoulder_block, foundry_buster, gravity_bomb, gutwrench_throw, hyper_dragon, irish_whip_clothesline,
iron_coffin, iron_spinebuster.

![picture 8 of the eight moves](moves-2/picture-8-cut-off.jpg)

## Move by move

Worst first to fix: meteor_powerbomb, irish_whip_clothesline, hyper_dragon, grindstone_leglock, gravity_bomb.

### flying_shoulder_block

- 1 to 3 and 7: the men are drawn below the line the game stands them on (about 16% of a man's height).
- 8: shared fault above.

### foundry_buster

- 8: shared fault above. Otherwise it reads well.

### german_suplex

- 1: the thrown man's head is off his neck and the stump shows.
  ![](moves-2/german_suplex-1.jpg)
- 7 and 8: the thrown man's head is mostly hidden.
  ![](moves-2/german_suplex-7.jpg)

### gravity_bomb

- 5: a stray stump sits above the attacker's head.
  ![](moves-2/gravity_bomb-5.jpg)
- 7: the attacker is headless and his head is down by the thrown man.
  ![](moves-2/gravity_bomb-7.jpg)
- 8: shared fault above.

### grindstone_leglock

- 3: the attacker's head is tipped over, off the line of his neck.
  ![](moves-2/grindstone_leglock-3.jpg)
- 5: two detached arm pieces float above the pair.
  ![](moves-2/grindstone_leglock-5.jpg)
- 6: a whole detached arm floats above the pair.
  ![](moves-2/grindstone_leglock-6.jpg)

### gutwrench_throw

- 8: shared fault above. Otherwise it reads well.

### hyper_dragon

- 1: the thrown man's head is off his neck and the stump shows.
  ![](moves-2/hyper_dragon-1.jpg)
- 6: the thrown man's neck stump shows and both heads are bunched at the attacker's face.
  ![](moves-2/hyper_dragon-6.jpg)
- 7: the blond head floats high above the bodies.
  ![](moves-2/hyper_dragon-7.jpg)
- 8: shared fault above.

### irish_whip_clothesline

- 3 and 4: the attacker's head sits off his neck.
  ![](moves-2/irish_whip_clothesline-4.jpg)
- 5: the attacker is headless where he stands, with the head floating above the stump.
  ![](moves-2/irish_whip_clothesline-5.jpg)
- 6: the heads are jammed together and the attacker's stump shows.
  ![](moves-2/irish_whip_clothesline-6.jpg)
- 7: both necks are bare stumps and both heads are piled between the men.
  ![](moves-2/irish_whip_clothesline-7.jpg)
- 8: shared fault above.

### iron_coffin

- 7: a stray finger piece floats to the right.
  ![](moves-2/iron_coffin-7.jpg)
- 8: shared fault above.

### iron_spinebuster

- 7: a black blob sits on the attacker's shoulder.
  ![](moves-2/iron_spinebuster-7.jpg)
- 8: shared fault above.

### iron_vise_crab

- No faults found.

### ironjaw_boston_crab (minor)

- 6 and 7: the attacker's head is tipped back and sits a little off the neck.
  ![](moves-2/ironjaw_boston_crab-6.jpg)

### keystone_ankle_lock

- 1: a stray arm piece sits above the attacker's head.
  ![](moves-2/keystone_ankle_lock-1.jpg)
- 4: a stray arm above the attacker and his head tipped over.
  ![](moves-2/keystone_ankle_lock-4.jpg)

### meteor_powerbomb (worst)

- 4: the attacker is headless where he stands and his head is off to the left.
  ![](moves-2/meteor_powerbomb-4.jpg)
- 5: the thrown man is headless and a stray hand floats by the attacker.
  ![](moves-2/meteor_powerbomb-5.jpg)
- 6: both neck stumps show.
  ![](moves-2/meteor_powerbomb-6.jpg)
- 7: the attacker is headless and his head is down by the thrown man.
  ![](moves-2/meteor_powerbomb-7.jpg)

### midnight_sleeper

- 1: the thrown man's head is off his neck and the stump shows.
  ![](moves-2/midnight_sleeper-1.jpg)
- 6: the attacker's head is tipped back off the neck and the stump shows.
  ![](moves-2/midnight_sleeper-6.jpg)
