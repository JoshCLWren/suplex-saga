# Move review report — Jan 1 2027

Source data: `move-review.json` (same directory). Animated GIFs reviewed on the local move review page (47 moves, 141 GIFs, true 1× speed). Verdicts posted to each PR as `review: pass/changes <sha>` comments.

## Summary

- Moves reviewed: **47**
- Approve (pass): **15**
- Needs-work (changes): **28**
- Reject: **4**

## Issue types flagged

### 1. Naming / move identity (unclear or misleading names)
Josh repeatedly asked "what is this move?" for invented names. Either rename to the real move or justify the name.

- anvil_lariat — "running is horrible… this is a good clothesline but…"
- apex_cutter — "name should just be cutter"
- foundry_buster — "what is a foundry buster this looks like a spinning spinebuster"
- grindstone_leglock — "looks like a cloverleaf or figure four but the name is awful"
- hyper_dragon — "what's a hyper dragon? is this a bridging german?"
- iron_vise_crab — "not sure what this name or move is… made up name"
- midnight_sleeper — "midnight? why midnight?"
- missile_dropkick — "flying looks dumb… missile would mean they are on their side"
- solar_flare_slam — "never heard of this… feats of strength should show struggle"
- starfall_splash — "what is a starfall splash… looks like a five star frog splash"
- storm_dragon_suplex — "bad name but looks good"
- thunder_lariat — "thunder?"
- titan_pile_slam — "what is this? a piledriver?"
- undertow_crossface — "undertow? wtf?"
- volt_dropkick — "volt?"
- vortex_clutch — "vortex?"
- cyclone_suplex — "needs to be moved to not collide with ropes"
- top_rope_splash — "gravity is wrong"

### 2. Animation quality (stiff, floppy, ragdoll, hyperextension, glide, gravity)
- anvil_lariat — arm hyperextends elbow; running looks bad; reuse a good running animation
- flying_crossbody — arms and run stiff/uncoordinated; needs more lateral rotation for chest-to-chest
- spinning_backfist — arm looks like a ragdoll
- thunder_lariat — lariat arm floppy in windup/running, then stiff/hyperextended
- tilt_a_whirl_slam — movement looks right but slow; fight glide of giver; upper bodies good
- missile_dropkick — pause that defies gravity
- top_rope_splash — gravity wrong
- solar_flare_slam — should show struggle, less fluid motion
- running_dropkick — dislike flatback dropkicks; traditional side landing; possible dupe
- dropkick — shouldn't be a flatback bump; giver should be on their side in the air

### 3. Contact / positioning errors
- blaze_powerbomb — blocked: taker's knees bending the wrong way
- ddt_spike — hold isn't around the taker's neck
- diving_elbow_drop — giver's elbow should be tucked in and pointed at taker
- elbow_drop — miss shouldn't be taker sliding; giver should move and hit mat
- exploder_suplex — hit shouldn't go through the ropes
- cyclone_suplex — move to avoid rope collision; miss shouldn't have giver spinning
- spear — arms shouldn't be tucked like chicken wings on miss/blocked

### 4. Outcome differentiation (miss/blocked should differ; shared animations)
- elbow_drop — miss animation wrong
- cyclone_suplex — miss shouldn't have giver spinning
- tilt_a_whirl_slam — "for a lot of these they should have the same miss and blocked animation. we should really start sharing things!"
- titan_pile_slam — block has weird hyper knee extension seen in others; hope we are reusing things but not the right things

### 5. Reuse / sharing opportunities
- anvil_lariat — reuse a good running animation
- tilt_a_whirl_slam — share miss/blocked animations across moves
- titan_pile_slam — reuse patterns but fix which ones

### 6. Rejected moves (do not promote)
- kneeling_side_slam — "what is this move it's dumb" → reject
- tornado_neckbreaker — reject
- volt_dropkick — reject
- vortex_clutch — reject

## Approved moves (15)
avalanche_driver, backdrop_driver, diving_crossbody, enzuigiri_kick, fist_drop, flying_shoulder_block, forearm_to_the_back, frog_splash, gutwrench_throw, low_blow, moonsault, northern_lights, running_lariat, anchor_armbar, keystone_ankle_lock

## Recommended next actions for coordinator
1. Route each "needs-work" note to its PR author as specific blocking findings.
2. Rename invented moves or justify names before promotion (18 naming flags).
3. Address contact/positioning bugs (7 flags) — these are gameplay-visible.
4. Investigate shared-animation reuse to fix the "glide"/"hyperextension" cluster.
5. Keep the 4 rejected moves as Draft (do not promote).
6. Only make owner-approved and independently checked moves Ready in their existing normal PR; do not open separate promotion PRs or mass-promote.
