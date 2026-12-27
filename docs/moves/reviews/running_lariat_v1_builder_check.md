# Running lariat v1: base family verification

Refs #277. Uses the existing `docs/moves/running_lariat.md` master action table. This PR supplies the
first running-family builder and its base run-in strike only, not Irish whip, rope rebounds or the
other running moves. Those require their own sheets/validation. No shared Blender source changes.

- The attacker's root and both foot tracks are controlled by the sheet. Support points remain
  world-anchored while a separate foot travels; the approach, strike, follow-through and turn back
  are independent from the defender's reaction. Shape-preserving interpolation and uniform 30 fps
  sampling avoid alternating frame spacing. The stage distance is shortened slightly to fit the
  existing camera; the attacker stays on the far-side lane.
- The strike uses the sheet's shoulder/arm numbers and a fitted chest-contact path in that lane.
  Defender reacts after the contact, then releases and falls; the arm clears before the upper-back
  landing. The free arm settles and the other comes to the chest at the end.
- Native geometry measurements from the final spec: chest-contact capsule gap 3.53/3.62/-0.01 cm
  in GIF f16/17/18, within the existing 6 cm contact tolerance. Before the contact (f15) the gap is
  18.45 cm. At initial actual mat impact f26, upper-back proxy is -2.0 cm, lower torso 10.2 cm and
  head 6.5 cm above the mat; full physical rules pass. No overlap cap created, no validator tolerance
  modified. Normal contact overlap only explicitly allowed for the arm/chest in the sheet window.
- The fixed camera partly occludes the contacting arm as the two silhouettes pass; the full GIF
  and frame sheet need independent artistic review. Two pop warnings and one small overlap warning
  are still reported and are not suppressed.

Canonical four-decimal operations are independently executed and recorded in this standalone family,
preserving the builder/replay comparison (not replaying the generated spec to fake a match).
No Codex invocation and no fabricated numerical review score. No dist, package version, save handling,
or game-source changes.

## Initial candidate and full-gate recovery

The unchanged complete `check_move.sh running_lariat v1` failed three times on the preceding
physically green candidate at render exit 137 (including after the other renderer stopped and
with one Blender/LP/OMP software thread). The cloud host had about 2.5 GiB available memory out of
9.7 GiB. The script offers no frame-range or resume option. The final candidate therefore uses the
existing documented `render.sh --move ... --start F --end F` flags in independent 7-frame ranges.
Every final frame is an actual native Blender render. During the visual check I found right-edge
clipping in the turn, corrected only the recovery layout, and rerendered all changed frames 26–48.
The first 26 retained frames have exactly identical serialized pose keys and actual mesh/proxy
samples. All 49 final sample records match the independent full-sequence sample exactly;
cross-range capsule radii differ by less than 1e-7 m. The unchanged rules evaluate the combined
full sequence: **VALIDATION PASS, 0 errors / 3 warnings**. Raw image alpha bounds confirm no edge
clipping in any frame. The actual GIF and 18-frame sheet were inspected; the fixed far-side view
still partly occludes the arm at impact and overlaps silhouettes near the recovery, so independent
artistic approval is outstanding. Pop warnings remain (A 73, B 35 cm/frame²).

Final standalone checks on the exact final files:
- Builder replay exact-file comparison and independent pose equivalence: 0.0000 mm over 49 frames.
- All eight baseline comparisons: 0.0000 mm; only the running-lariat baseline refreshed.
- 28 rule unit tests passed.
- Existing original rig blob b9ac659aafadc23865671b3bf63f1f6bbd434af4, Blender 5.3.0.
- pnpm check not run, no TS/game code changed.

## Final unchanged single-session gate: PASS

After the owner authorized removing exactly 27 byte-identical original-rig backup files, 196 MiB
was reclaimed (66 to 262 MiB available). No rig/source/evidence/log/cache or unique backup was
removed. Retrying the unchanged gate with a workspace TMPDIR and one-thread software renderer
succeeded, exit 0:

```
RENDERED 49 frames
VALIDATION PASS: 0 errors, 3 warnings
running_lariat builder vs replay: EQUIVALENT: worst 0.0000 mm at frame/actor/bone None, 49 frames
[all eight baseline comparisons EQUIVALENT: 0.0000 mm]
Ran 28 tests in 0.248s
OK
GATE PASS (running_lariat): evidence in docs/evidence/blender/running_lariat_retry-v1.gif
```

The complete single-session GIF and 18-frame sheet are byte-identical to the committed v1 evidence:
GIF SHA256 e88b59ecffdb6e3109968e19966b793d10ae93b582abc3b956b1bd9adb606276;
sheet SHA256 788b8852f9dba84aa78eb29a7143fef1dbc389b8ddd678cff6be74a632a378e0.
No duplicate evidence assets need be committed. Independent artistic review is still required
because the camera partly hides the contact and the projection overlaps near recovery. The three
warnings remain visible; no rule was relaxed. No source or asset in another move was changed.

Model: gpt-6.2-astra
