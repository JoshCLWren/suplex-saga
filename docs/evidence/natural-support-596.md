# First gym: natural shared support poses (#596)

Based on main e0e4fddc, after the approved real ring. The owner's chicken-wing
observation was reproduced in the actual source Kojiro, Tane and Lazaro cache:
the old ready and all four breath poses extended each upper arm sideways (out
0.62/0.60), standing spread arms, the tired pose knelt, the two walking frames
mixed a walk and a run, one running arm repeatedly stuck out, and face-down
resting used the raised-arm, bent-knee cover pose.

![Actual source model before/after support frames](natural-support-comparison.png)

The new posture is model-space rather than a screen-space wing: bent shoulders
close to ribs, asymmetric hands near chest, soft staggered knees, relaxed
standing arms. Breathing preserves those limb directions. Walking and running
have reciprocal upper-arm/leg cycles; the two walking stills are the opposite
phases of the same walk. Tired is a forward-leaning standing pose. Separate
native face-down resting and pin cover frames preserve every existing numbered
pose, while landing, pin target, submission finish and speech bubble placement
use the named ground frame. No authored move JSON, outcomes, rules, timers,
model identity, texture resolution, or ring geometry changed.

On actual Tane, the new idle elbow positions are only 4.95/3.37 cm beyond their
shoulders; wrists are 1.29/1.36 m high, hips 0.937 m. Breath has the same
limb directions and ankle/hip heights. The tired hips remain 0.944 m high,
rather than kneeling. Actual source frame comparison above includes all three
active models. The resting face-down frame is visually below the raised cover;
this is a static support-pose adjustment, not a claim of complete motion polish.

The existing lossless 2048×2464 source-quality sheets were rebuilt with
`tools/roster/faces.entry.ts` / `sourceGymSheet(id)`, using the exact existing
native models and material/texture data. The normal generator is
`node tools/roster/faces.mjs --source-only --gym-only --model=<id>`.
Each of the four sheets has exactly the same 29 populated cells as before plus
the new face-down cell 85 (all 30 inspected by alpha bounds); content hashes
and new paths are in the model manifest. Generation times in local software
Chromium: Kojiro 32.533s, Tane 31.543s, Lazaro 35.287s, Esteban 25.774s.
Esteban remains held from ordinary gym selection/loading; its cache is updated
only to prevent a latent stale-pose mismatch if it is enabled later. Superseded
generated PNGs are absent from the current manifest/tree and remain in git
history. No source GLB or portrait bytes changed, and live file moves still
use their actual source meshes.

## Real phone-size ordinary match

![Kojiro, Tane and Darius at the ordinary 390×844 move menu](natural-support-phone.png)

Actual cold title -> create Kojiro -> book Tane -> ring bell, 390×844
software-rendered touch-emulated Chromium; both source wrestlers and Darius
visible in the newly merged native ring. Cold booking to move menu 5.192s.
The normal match menu includes the current Ready Quick Jab, Knife-Edge Chop,
Snap Suplex, Body Kick and Body Slam. The proof uses no modified unit state or
reference rig. Quick Jab completed and returned to the real player menu after
a two-turn exchange; the exact new Kojiro/Tane caches and native GLBs were
requested, with zero page errors and zero missing requests. Did not replay
an entire match for this bounded support-pose change.

Focused tests: 38 passed in 7 files (new guard/breath/walk/run/down/cover
regression tests and breathing, moves, first gym, source quality, ring and
referee). Type checking, targeted lint, file-size check and touched formatted
files passed. Hosted CI and independent review remain required. Physical
handset/full natural match and separately authored move contact/transition
quality are not claimed by this checkpoint.
