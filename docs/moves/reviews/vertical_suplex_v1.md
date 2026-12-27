## 1. Score — 7.5/10

Unmistakably a **delayed vertical suplex**. The inversion sells the strength beautifully, but the landing and lack of visible strain cost it weight.

## 2. What's working

- **Frames 8–16:** Convincing front facelock and shared compression before the lift.
- **Frames 24–40:** B's hips rise before his boots. The lift has a believable sequence.
- **Frames 40–100:** Excellent inverted silhouette. A stays upright underneath B.
- **Frames 104–113:** The backward commitment and accelerating rotation are immediately readable.

## 3. Fixes, highest priority first

All proposed values below use **60 fps sheet frames**. Unlisted columns remain unchanged.

### 1. Give the impact a distinct contact frame
**Frames 113–117.** Both men appear down at 115, then bounce at 117. The current touchdown precedes the designated impact, making the recoil look disconnected from the collision.

- Timing: `touchdown: 231 → 234`, `impact: 234 → 234`.
- Sheet 231: A torso **-80**, B torso **255**.
- Sheet 233: A torso **-85**, B torso **262**.
- Sheet 234: retain **-89 / 267**. Make this the first mat contact.

### 2. Put some muscular effort into the hold
**Frames 40–100.** A looks almost frozen for two seconds. Supporting an inverted man should require visible corrections through the knees and hips.

| Sheet | A torso | B torso | A knees | B knees |
|---:|---:|---:|---:|---:|
| 104 | -7 | 178 | 14 | 7 |
| 128 | -3 | 181 | 5 | 4 |
| 152 | -5 | 180 | 9 | 5 |
| 176 | -8 | 178 | 15 | 8 |
| 192 | -4 | 181 | 6 | 4 |

Keep the full 120-frame hold.

### 3. Keep B folded longer during the initial lift
**Frames 20–30.** B's lower body swings outward quite early. His knees should remain gathered while his pelvis travels upward.

- Sheet **44 / 48 / 54 / 60 / 66**, B knees → **40 / 45 / 42 / 30 / 15**.
- Sheet **48 / 54**, B torso → **113 / 130**.

### 4. Let go before the bodies separate
**Frames 111–115.** A's arms remain entangled with B as their heads approach the mat. The neck needs clearance before impact.

- Grip schedule, `(facelock, waist grip, draped arm)`:
- Sheet 224 → **(0.85, 0.90, 0.10)**.
- Sheet 228 → **(0.35, 0.50, 0)**.
- Sheet 231 → **(0, 0, 0)**.

### 5. Reduce the sustained leg curl after impact
**Frames 117–144.** B's boots remain elevated long after the initial recoil. His legs need a clearer kick, drop and rest.

- Sheet **241 / 246 / 254 / 266 / 288**, B knees → **45 / 20 / 8 / 20 / 10**.
- Sheet **246 / 254**, B torso → **270 / 270**.

The renderer also adds a separate leg curl, so this last adjustment may only partially resolve the floating boots.

**Preserve the lift duration, vertical silhouette and two-second stall.** Those are already the signature of this move.