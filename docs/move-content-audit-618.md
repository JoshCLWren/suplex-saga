# Content audit: 29 draft moves

Audited the 29 files at `d80de38d`, including all 35 result tracks and their effective end poses (792 keys). Read the named contacts, wrist/foot targets, support and release windows, hips, root turns and recovery keys against the stated end positions. The 26 conversions have only hit tracks. Body Slam, Camel Clutch and Top Rope Splash also have miss/blocked tracks. All remain drafts.

Ten move files changed. A successful format check is not a claim that a renderer reached a target or that a mesh did not clip; no model geometry or images were used. Heights below are hit-track final hips (metres), not head or foot heights.

| Move | Hit ending A / B; hip heights | Content finding |
|---|---|---|
| `anvil_press_slam` | standing / down; 0.94 / 0.16 m | Unchanged. Both supporting palms span the overhead lift; B lands low. |
| `belly_to_belly` | standing / down; 0.88 / 0.13 m | **Fixed.** Kept waist support through f21, not f19: B still rises in that gap. The wrap now follows B rather than turning back toward A’s chest before release. |
| `big_boot` | standing / down; 0.93 / 0.16 m | Unchanged. One foot supports the kicker; boot strike followed by a down receiver. |
| `blaze_chop` | standing / standing; 0.93 / 0.92 m | Unchanged. Open-hand strike, defender recoils and returns upright. |
| `body_kick` | standing / standing; 0.93 / 0.94 m | Unchanged. Shin/chest contact; guard and standing recovery. |
| `body_slam` | standing / down; 0.95 / 0.12 m | **Fixed.** On the hit, open hands were still targeting B’s thigh and upper back at mat impact, after the scoop had ended. Both open hands now follow A’s own arms into the follow-through. Miss, blocked and the size override were kept. |
| `camel_clutch` | standing / down; 0.94 / 0.15 m | **Fixed.** Flat → seated pull → release. B’s pitch changes from 90° prone to 51°, chest bend −12° at the hold, with grounded hips. Both wrists target the chin; both forearms rest on A’s thighs. |
| `elbow_smash` | standing / standing; 0.91 / 0.91 m | Unchanged. Elbow contact and upright recoil. |
| `european_uppercut` | standing / standing; 0.92 / 0.91 m | Unchanged. Uppercut and standing return. |
| `exploder_suplex` | standing / down; 0.94 / 0.16 m | Unchanged. Wrap plus scoop support the lift; thigh support is not mistaken for the draped arm. |
| `fist_drop` | standing / down; 0.95 / 0.16 m | Unchanged. Fist contacts the grounded receiver; attacker recovers to feet. |
| `forearm_to_the_back` | standing / standing; 0.90 / 0.91 m | Unchanged. Rear forearm contact, upright receiver at exit. |
| `frog_splash` | standing / down; 0.96 / 0.16 m | **Fixed.** Opening grip targets at near/far rope origins had zero offsets. Both wrists now use opposite grip points measured against the one active corner: ~32 cm forward, ±38 cm sideways, 20 cm above the 1.30 m pad (source wrists at 1.50 m). Release timing unchanged. |
| `german_suplex` | standing / down; 0.93 / 0.16 m | **Fixed.** Waistlock now stays attached through bridge_last, the last held pin frame; hands still release on the next key. |
| `haymaker` | standing / standing; 0.87 / 0.88 m | Unchanged. Punch and stagger; neither finishes down. |
| `iron_forearm` | standing / standing; 0.92 / 0.90 m | Unchanged. Forearm/chest beat and balanced standing finish. |
| `kneeling_side_slam` | standing / down; 0.93 / 0.16 m | **Fixed.** Back hand and scoop now track B through f32, the last carry key before release (previous ends f29/f28). The draped arm still lets go earlier. |
| `knife_edge_chop` | standing / standing; 0.93 / 0.94 m | **Fixed.** Settled the stepping rear foot through the final two recovery keys: B’s right sole ended 8.15 cm above the mat; now 0. No change to strike or recoil. |
| `leg_drop` | standing / down; 0.92 / 0.16 m | Unchanged. Thigh contact and recovery; B remains grounded. |
| `quick_jabs` | standing / standing; 0.93 / 0.93 m | **Fixed.** Settled the stepping rear foot through the last two recovery keys: B’s right sole ended 5.82 cm off the mat; now 0. The lead foot stays planted. |
| `running_big_boot` | standing / down; 0.93 / 0.16 m | Unchanged. Approach and standing-to-down strike. |
| `running_lariat` | standing / down; 0.86 / 0.16 m | Unchanged. Approach, chest contact, down finish for B. |
| `sidewalk_slam` | standing / down; 0.96 / 0.16 m | **Fixed.** Waist/side contacts targeted empty space 35.98/54.04 cm sideways from belly. Put them 15/16 cm off centre and make the wrapping hand follow B. Thigh scoop stays independent. |
| `snap_suplex` | down / down; 0.13 / 0.19 m | **Fixed.** The waist wrist was 32.21 cm ABOVE the belly anchor. Moved it to 4 cm above, with the side grip intact. Both bodies finish down; B’s legs are still raised, not a standing finish. |
| `stomp` | standing / down; 0.94 / 0.16 m | Unchanged. Two separate foot contact windows; B stays down. |
| `superkick` | standing / down; 0.93 / 0.17 m | Unchanged. Boot/head target and low final pelvis. No claim of rendered boot contact. |
| `titan_pile_slam` | standing / down; 0.88 / 0.16 m | Unchanged. A’s shoulder/waist grip and B’s thigh grips have distinct owners. Release and grounded finish are present. |
| `top_rope_splash` | down / down; 0.20 / 0.16 m | Unchanged. Perch, flight, cover, roll clear; both end low on hit. Miss and blocked also checked. |
| `vertical_suplex` | down / down; 0.13 / 0.16 m | Unchanged. Facelock and waist grip cover vertical ascent; they end before freefall. Both men finish down. |

## Format decisions

**Must change now:** none demonstrated for these 29 draft performances. A hold can encode the pull itself, reachable body-part targets, support windows, release and independent end stances. A contact is not a constraint solver: changing a grip record alone does not move the other wrestler. Author the hips and spine too.

**Can wait:** per-contact tolerances/influence, alternate acceptable surfaces, ordered simultaneous impacts, full finger/axial twist, original Blender curves/tangents and multiple gameplay/sound impacts per result. The current format represents repeated physical beats with separate contacts; extra gameplay impacts would need an event list if those hits must independently do damage or play sound.

**Not a format gap:** the frozen legacy sources do not supply distinct miss, block or size-specific performances for the 26 conversions. Those still need authoring if required. Exact skin contact, clipping, effective reach and interpolation across a corner transition need the poser and model-size verification, not a promise inferred from JSON.

Verification: `pnpm move:check` checks all 29 files successfully.
