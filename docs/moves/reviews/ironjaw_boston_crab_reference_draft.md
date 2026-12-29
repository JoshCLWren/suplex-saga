# Boston Crab: rough reference-only draft (polish blocked)

Separate candidate: `moves/ironjaw_boston_crab_reference_draft.json`. The original
empty `moves/ironjaw_boston_crab.json` and all its rules remain unchanged. This
is a fictional game animation draft, **not** a tutorial or Ready move.

Observed the official [WWE WrestleMania 25 Jericho/Legends ringside still](https://www.wwe.com/shows/wrestlemania/25/photos/roadtowrestlemania/jericholegends)
and the [project move sheet](../../moves/ironjaw_boston_crab.md). The still shows a
low seated performer facing away from the prone receiver, a broad stance and
both raised boots visible. The still does not show the transition or timing;
those are authored, not observed. The reference candidate aims for a restrained
theatrical silhouette, a cooperative roll and a clear release, not physical
submission mechanics.

![Reference-only side/front pose strip](../../evidence/ironjaw-boston-crab-reference-hit.jpg)

```sh
pnpm move:check moves/ironjaw_boston_crab_reference_draft.json
pnpm move:strip ironjaw_boston_crab_reference_draft --reference all
pnpm move:clips moves/ironjaw_boston_crab_reference_draft.json medium medium
pnpm check
```

One hit outcome, fourteen named keys, 3.36 s authored duration excluding the
indefinite held interval. Starts with a downed receiver, explicitly rolls to
prone, holds at the named `hold` pose, releases, and ends with the attacker
standing beside the downed receiver. Miss/block and size-pair overrides are absent.

## Observed limitations

Strict checker passes, but visual quality is **not approved**. Reference-only
side and front strips were inspected. The approach and stable held silhouette
are a usable editing starting point; the turnover has conspicuously stiff
movement and intersecting limbs, and the recovery is not production-ready.
The bounded revision reduced capsule warning intervals from 98 to 47; none
after 1.436 s. Worst self overlap is 16 cm during the turnover, worst cross-body
overlap is 12 cm. At the held key both staged hand target errors are ~0.04 cm
on the reference rig, but the maximum guide error during the approach/turn is
26.56 cm. The intended seat support has ~4.72 cm proxy separation. This is
an unresolved visual/physical contact problem, not verified support.

At 30 Hz reference sampling the maximum intended planted sole target error
is 5.23 cm; a defender thigh envelope dips as much as 12.25 cm below the mat
during release. The receiver's mat support also needs mesh-level examination.
No warning during the held key does not prove actual mesh contact. No model
packs, gear, actual sizes, video or full match could be checked here.
Further pose work and independent real-model visual review are required before
promoting or replacing the original move.

Full gate on isolated source: 152 test files, 837 tests; typecheck, lint, and file-size checks passed.
