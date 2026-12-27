## 1. Score — 8.5/10

Unmistakably a **delayed vertical suplex**. The lift, stall and backward throw are convincing. The landing and recovery still lack weight.

## 2. What's working

- **Frames 8–20:** Excellent shared compression. A visibly loads his legs before lifting.
- **Frames 24–40:** B's hips lead his boots upward much more naturally now.
- **Frames 40–100:** Strong vertical silhouette. The two-second stall sells A's strength.
- **Frames 104–113:** Convincing backward acceleration and much cleaner separation of the arms.

## 3. Fixes, highest priority first

All changes use **60 fps sheet frames** and the existing v2 values. Unlisted columns remain unchanged.

### 1. Let B's legs settle after the impact
**Frames 122–144.** B keeps both boots suspended above the mat. The sustained abdominal contraction makes him look as though he is performing a leg raise.

- Sheet **241 / 246 / 254 / 266 / 288**, B knees → **35 / 10 / 0 / 8 / 0**.
- Sheet **254 / 266 / 288**, B torso → **270 / 268 / 270**.

The renderer adds its own abdominal curl and unilateral leg lift. These edits can reduce the problem but cannot entirely eliminate it.

### 2. Make the last portion of the fall faster
**Frames 111–117.** Both men are nearly horizontal by 115. The remaining descent has too little angular travel to sell the collision.

| Sheet | A torso | B torso |
|---:|---:|---:|
| 224 | -60 | 228 |
| 228 | -70 | 241 |
| 231 | -77 | 251 |
| 233 | -85 | 262 |
| 234 | -89 | 267 |

Keep touchdown and impact at **234**. The supplied samples skip that exact frame, so first shoulder contact remains unverified.

### 3. Give A a more decisive recovery
**Frames 122–144.** A remains nearly supine while B is selling the move. The attacker should begin recovering his balance and lifting his shoulders.

- Sheet **254 / 266 / 288**, A torso → **-90 / -72 / -45**.
- Sheet **254 / 266 / 288**, A knees → **35 / 50 / 65**.

### 4. Soften the transition into the vertical stall
**Frames 30–40.** B's legs straighten rather abruptly as A finishes the press. Let the knees trail the pelvis slightly longer.

- Sheet **60 / 66 / 72 / 76 / 80**, B knees → **32 / 22 / 12 / 7 / 5**.

**Keep the existing grip schedule, lift duration and full two-second hold.** Those portions are working well enough to leave alone.