# Fist Drop v1 — visual review and evidence

Refs #450. Repair of the Mistral Vibe review on PR #565, head 4c110fe2, comment 8162358644.

The first version remains v1; this is the compact stance repair, candidate L. Only the authored move channels, regenerated spec, own pose baseline and evidence changed. Existing strict rules are byte-identical. The catalog entry and held-back runtime registration permit the move editor to find the built move without presenting an unexported clip in a match.

- Knee offset in the kneel hold: 29.62–30.05 cm lateral to the receiver's centerline, down from ~52 cm. The stance intentionally places it approximately 22 cm headward of the shoulder line to avoid the receiver's arm and torso; this remaining headward offset is disclosed.
- Impact shoulder-to-wrist distance 27.0/24.3 cm at f31/32, compared with ~49 cm before, visibly bent instead of straight. The contact wrist target is unchanged; the elbow pole and rebound path were adjusted to avoid the attacker's own head.
- Both wrestlers were examined over 65 frames in the game view and an opposite-angle view. Independent visual review (Terra) **7.2/10 PASS** for the named v1 repair. Not a formal Duet approval.
- Actual intermesh BVH triangle pairs occur only at f31/32 and are limited to the intended staged right hand/fingers versus Head contact. Signed ray-vote diagnostics contain isolated deep outliers from nonwatertight shells (including f30, where direct intermesh pairs are zero); do not read these as certified zero self-intersection. The new impact/rebound own-head intersection from the rejected intermediate candidate K was removed. The brief f7–9 cheek contact is unchanged from the initial v1. Some close arm/torso proximity and mesh self-overlap diagnostics remain; the independent visual reviewer found no material new clipping in the two views.
- Strict validator passed with 0 errors and two warning categories: slight proxy overlap f29/30/34/48/49 and motion-pop (14 frames, worst 47 cm/frame²). No rule changes or broadened overlap allowance.
- `tools/blender/check_move.sh fist_drop v1` **GATE PASS**; builder replay equivalent 0.0000 mm, 65 frames; full pose-baseline equivalence passed; 33 rule tests passed.

Reference material: [authored Fist Drop sheet](../fist_drop.md) and match coverage identifying the standing fist drop in the 1991 Royal Rumble (https://tjrwrestling.net/review/wwe-royal-rumble-1991-review/). The reference player did not play during review, and no match footage was copied.

- [GIF](../../evidence/blender/fist_drop_v1.gif), SHA256 `a52682e1a70f142ed10acc8ce7b46e3dd8d1402429b61d3897ae974578d976e0`
- [Frame sheet](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/blender/fist_drop_v1_frames.png), SHA256 `4791fa26e061aed227ed05c8aabc6554768c7ae612c1bf4185b4aae74988de16`
