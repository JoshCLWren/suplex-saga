# Running lariat: actual visible upper-chest contact (editable Draft)

Refs #495. Derived from exact latest prior Draft #709 at
`749d1d54c97d2037e4133ea2a150da3c49428fa2` (source blob
`426d71237b2a5a83f0271137af4cc0d81baea51b`), leaving that branch untouched.
The owner-provided [AJPW lariat reference](https://media.tenor.com/zDh-E4AdVf0AAAAM/lariat-ajpw.gif)
was examined frame by frame: head control and rear-arm load (frames 0–20),
the striking arm drives across the neck/upper chest (21–24), then the
defender rotates backward (24–33). The old candidate looked like a compact
punch to empty air from the side.

Only seven existing **hit** pose keys (.690, .717, .744, .770, .790, .810,
.835 seconds) have changes: moderate shoulder/body drive, a smoothly
turned defender chest (up to 27 degrees from the head-control position),
and a more extended diagonal striking upper arm/forearm toward the actual
collarbone. The impact remains exactly .770s; duration, endings, all
metadata, contact/rule records, Draft status, all miss/block data and
existing planted foot targets are unchanged. No shared source code change.

## Actual skin surface vs capsule

The old right forearm at .770 was visually separated even though the
envelope capsule reported 3.3cm overlap. I sampled the actual posed source
Kojiro and Tane native skins (not the simplified rig or a capsule):
5,259 vertices with dominant right forearm skin weights >0.55 and 11,743
vertices with dominant defender upper spine/neck weights >0.55. Nearest
sampled skin vertex distances are approximations to the surface, not exact
triangle intersection. A signed frontal x comparison within 18mm matching
y/z neighbourhood tracks approximate depth, not true signed mesh distance.

| Hit time | New nearest forearm/upper-chest skin separation |
| --- | ---: |
| .744 s | 7.98 cm |
| .750 s | 5.87 cm |
| .770 s (authored impact) | 0.87 cm (old 8.09 cm) |
| .790 s (recoil starts) | 0.43 cm |
| .792 s | 0.88 cm |
| .810 s (releases) | 6.35 cm |

At authored impact the approximate frontal surface overlap is only 0.94cm;
elbow bend improves from 38.3° to 19.4°, and the arm visibly reaches across
the high chest/collar rather than ending in front of his own torso.
The actual source models' body-size pair is medium/small, heights
1.718m/1.688m. No all-nine size fit is claimed.

![Actual .744/.770/.790 two-angle contact proof](https://raw.githubusercontent.com/JoshCLWren/suplex-saga/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/lariat-visible-contact-495.jpg)

![Full sequence sampled from actual source-model proof](https://raw.githubusercontent.com/JoshCLWren/suplex-saga/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/lariat-visible-sequence-495.jpg)

[Full actual 24fps two-angle hit preview](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/lariat-visible-preview-495.gif).

Actual runtime file poser rendered full 24fps hit and extra named impact
samples; unchanged miss/block also rendered at ten samples each. Strict
move checker passes. The far hand remains partly occluded and the overall
strike is still compact; the earlier leg overlap at .875s remains unchanged
(max capsule warning 14.96cm, same exact prior sample). The contact envelope
overstates true strike-region overlap (13.3cm upper arm/chest warning at
impact versus actual sampled forearm contact above); no assertion that all
limbs are clear. This is an independently coordinator-inspected, editable
Draft improvement, not approval of anatomical quality or Ready promotion.
