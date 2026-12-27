# Haymaker v1: builder and independent artistic review

Refs #269. Adapted the reviewed Claude rough draft on `claude/blender-strike-channels` to the shared strike builder landed in #381. Mirrored the rear-hand strike from the authored notation so A's visible right arm swings from behind his shoulder; A remains screen left, lead left foot forward. No shared implementation or rule changes.

- Lowered the held-back fist (sheet f22/f24 hand up from 22.70/24.04 to 15.86/17.62 cm); f44 forward carry now 19.57 cm. Fitted hand distances using actual shoulder and arm lengths instead of letting the approximate draft path reach a nearly straight 5-degree elbow at contact.
- Actual f11/GIF (sheet f22) wrist 27.77 cm behind its shoulder, fist near ear height, elbow flexion 82 degrees; f16–19 elbow 70, 62, 51.7, 44 degrees. Knuckle height at contact 1.602m and 1.601m. The fist leads, with zero arm/head mesh triangle intersections.
- Actual fist-cheek gap f18=12.292 cm, f19=0.001 cm, f20=0.023 cm, f21=31.527 cm. At f19/f20 the fist/head meshes touch; paired horizontal rays through the evaluated head measure max directional penetration 2.939 and 0.337 cm. The coarse hand/head capsule depths/gap are 2.013 cm overlap and 0.376 cm separation. This physically respects the draft's 3-cm allowance; the shared validator's contact tolerance defaults to 10 cm, and its contact window was kept exactly as authored in the draft, not broadened. Actual mesh proves both intended rendered impact keys separately.
- A's lead and rear ball positions stay anchored to 0.01 cm in sampled keys; the lead sole touches the mat to rounding tolerance and rear skinned sole is within 0.8 cm. Rear heel rises and turns out as authored with no HEEL SHORT. B's rear ball travels 43.0 cm, sole clears 4.72/5.45 cm in the first stagger and lands f29 (sheet 58); lead ball travels 30.99 cm, sole clears 5.12 cm at f34 and lands f37 (sheet 74). Opposite supporting sole stays grounded. Head-whip peak sheet f46 precedes chest/torso recoil peak f54.
- Measured body clearance and independent critique led to final compact B guard, preserving the sweep silhouette. B's near blue fist during recovery f23–33 reads as defense, not a counterpunch. The existing shared guard is used; exact free-hand hanging below waist is not a separate supported channel and was not fabricated.

## Independent Astra artistic review

Rough draft 8.5/10; earlier corrected actual 45-frame candidate 8.5/10. Independent fresh visual recheck of the final regenerated 45-frame GIF: **9/10**. Compact B guard fixes the counterpunch illusion; f19 glove clearly meets cheek, f20–22 fist follows across while B rotates; full wind-up silhouette and balanced stagger. No material remaining visual blocker. Sustained blue near fist f23–33 reads defensively, not as a strike. Ready for duet's review (not a self-approval).

## Actual gate

Blender 5.3.0 software render, all 81 shared Blender files hash-matched main 53f43e8; main 11fc9b13 adds unrelated game code, no Blender changes.
`tools/blender/check_move.sh haymaker v1`: **GATE PASS (haymaker)**.
45 rendered frames, **0 errors, 0 warnings**; exact regenerated spec passed builder_replay byte comparison; builder/replay max 0.0007 mm at B ring finger f35; all 11 pose baselines equivalent; 28 rule tests passed. Only haymaker baseline created. Original .blend not modified. Visually inspected actual GIF consecutive frames, particularly f16–24 and recovery; final GIF/frame sheet included. Hosted pnpm check is the exact-head lint/test gate.
