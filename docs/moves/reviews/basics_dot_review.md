# Basic movements (#271): Dot review of Sol's original work

Reviewed Sol's pushed branch at 6749d653ea90a457102e7bd1c523e8bc6d0133c4. Every one of the eleven
original GIF blobs was downloaded and hash-verified, all GIF frames decoded, and every clip visually
reviewed at eight evenly-spaced frames (static poses once). All 21 mapping entries name an existing
action in original Blender rig b9ac659aafadc23865671b3bf63f1f6bbd434af4; their inclusive ranges match
the eleven GIFs. Inspecting the actual posed mesh revealed four floor-placement defects.

| Clip | Original minimum height above mat | Corrected minimum | Frames rerendered |
| --- | ---: | ---: | ---: |
| Fall backward | -11.53 cm | 0.00 cm | 55 |
| On back | -9.26 cm | 0.00 cm | 1 |
| Get up | -8.58 cm | 0.00 cm | 25 |
| Kneel | -4.95 cm | 0.00 cm | 29 |

The native library action is unchanged. `offsetZ` is the existing scalar root offset (metres);
`offsetZByFrame` optionally adds one offset per inclusive frame, indexed by `frame - startFrame`.
The corrected mapping stores the minimum required upward shift per frame only when the evaluated
mesh sinks through the mat. No lowering of natural airborne frames. The fall endpoint and the static
onback frame rendered independently are pixel-identical in their raw PNGs. The kneel, get-up and fall
retain their original choreography while resting against the mat. All four corrected clips were
rendered in Blender 5.3.0 from a copy of the verified rig, packed at the original 789×516 viewport and
30 fps timing with final hold, and visually inspected again. The other seven GIFs and their mapping
entries are byte-for-byte unchanged. Original rig hash is unchanged.

The library has no dedicated flex/taunt or straight lying-to-standing action. The original dance
taunt and tucked roll recovery are retained as documented preview substitutes; game integration and
paint-over remain outside this task.

Reproduce one corrected preview (use a copy; this helper never saves the scene):

```sh
cp tools/blender/wrestlers.blend /tmp/solo.blend
blender -b /tmp/solo.blend --python-exit-code 1 -P tools/blender/render_basic.py -- --pose fall_backward --out /tmp/fall
uv run tools/blender/pack_basic.py /tmp/fall docs/evidence/blender/basics/fall_backward.gif
```

Checks: real native actions/ranges and floor measurements, all eleven GIF frame counts and decoding,
four full corrected renders (110 frames total), visual samples, and Python compilation of the two new
standalone preview helpers. This is a solo-action catalog, not a family sheet/spec; the move-specific
GATE and family baseline do not apply. No game source or shared Blender code changed. pnpm check not
run in the Blender-only snapshot; full game CI/integrator check remains required.

Model: gpt-6.2-astra
