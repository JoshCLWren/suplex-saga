# Move files: how to read, fix and make a wrestling move

Everything you need to write a move is here and in `moves/move.schema.json`. `moves/snap_suplex.json` is a worked
example with a hit, a miss and a block.

**Status:** format 1. The game loads `moves/*.json` at launch and plays a validated `ready` move through the file
poser, including its authored hand-held weapons (#618). For developer testing, open the game at `/?move-import=1` to display **Import Move** and try a Ready file;
`draft` moves are hidden from matches, even if a baked clip with the same ID exists. At the December 29 snapshot the checked-in moves were
Drafts awaiting polish and approval; this is not a requirement that they stay Drafts. A green checker is not visual approval.

To copy a move the game already has, `pnpm move:from-clip <id>` reads its reviewed animation into the file
(setup in `tools/moves/clips/<id>.json`); add `--compare` to draw the two side by side.

## Start here

1. Copy the move closest to what you want to `moves/<id>.json`. Set `id` to the file name.
2. Change the key poses.
3. Run `pnpm move:check moves/<id>.json` and fix every line it prints.
4. Keep `status` as `draft`. It becomes `ready` once someone has watched it.

## See your move

The real-model `pnpm move:strip <id> [hit|miss|blocked] [attacker] [defender]` command draws the authored poses on two actual roster men and prints the PNG path. It bundles the same pinned Three.js and model loader as the game, no game HTML import map, CDN Three dependency, or retired clip library needed. It uses Chrome and the selected wrestler assets: the two source-quality gym starters by default, or any explicit model IDs. For example:

```sh
pnpm move:strip snap_suplex hit kojiro-sakamoto tane-whakatau
pnpm move:strip snap_suplex hit tane-whakatau kojiro-sakamoto
```

Copy the first output before the second (both write `node_modules/.cache/snap_suplex-hit.png`). Set `CHROMIUM_PATH=/path/to/chromium` for a custom installed browser. For continuous animation proof see the [move authoring loop](agents/move-authoring-loop.md). Actual both-casting [tool verification](evidence/real-strip-801/README.md). The strip
shows the two men and mat grid, not weapons or the ring. For a scene with props, ropes, posts and the active top
turnbuckle pad, use `pnpm editor` and open `http://127.0.0.1:8001/file-editor`. In a match, the file renderer draws
the men and authored props; the surrounding ring and turnbuckles belong to the outer match stage. Do not assume a
strip or editor overlay proves those contacts line up in the actual match.

Without the selected actual models or Chrome, use `pnpm move:strip <id> --reference [hit|miss|blocked|all] [attacker-size defender-size]`.
For example, `pnpm move:strip snap_suplex --reference all small huge` writes one SVG per authored outcome to
`node_modules/.cache/`. It uses the game's poser on the same 1.80 m reference skeletons and capsule geometry as
`move:clips`: every named key (plus intermediate times to fill short strips), fixed-scale side and front views, blue attacker,
orange defender, floor and scale reference. The sizes select file overrides, not actual small/huge meshes. To inspect genuine _reference_ height mismatch, use
`pnpm move:strip snap_suplex --scaled-reference all small huge`. This opt-in mode builds the same bone hierarchy at
representative measured heights of 1.55 m (small), 1.80 m (medium) or 2.15 m (huge), scales default capsule radii,
and selects the matching size-pair override. The output name contains `scaled-reference` and the strip labels both
heights; it does not replace the original 1.80 m reference strip. These are still not the roster's actual proportions.
Missing outcomes are reported. No Chrome, model packs or network are needed after installing dependencies.
These are diagnostic pose pictures, not real wrestler appearance or proof of actual contact; no gear, props or ring.

### Check clipping without the models

Run `pnpm move:clips moves/snap_suplex.json` after installing the project's dev dependencies. It uses #617's actual
poser and two joint-only 1.80 m reference skeletons. No model packs, WebGL, Chrome or network are needed to run it.
It checks each result, all its named keys, and intermediate samples at most 1/30 second apart. An empty draft has no
samples, not proof of clearance. Optional size arguments, e.g. `small huge`, select file overrides; they do not
pretend that the reference rigs are actual small/huge roster meshes. Opt in to differing physical reference heights with
`pnpm move:clips moves/snap_suplex.json small huge --scaled-reference`; the same three measured heights and size-pair
overrides as the scaled strip are used, not just the override class names.

For each uninterrupted overlap over 2 cm between the men or between non-neighbouring parts of one man, it prints the outcome, worst sampled pose
(or the neighbouring keys and time), parts and approximate depth in centimetres. Depth is the sum of the two capsule
radii minus the closest distance between their central segments. Positive depth is overlap, zero is touch. The
smaller-radius part is named first; this is not a guess about which man moved. Ordinary connected-joint seams and
shallow contact are ignored. Grips and supports can touch, but they do not turn off deeper overlap warnings.

Use `--radii profiles.json` to supply measured soft-tissue radii (metres, not
diameters), independently for each wrestler, for example
`{"attacker":{"chest":0.18},"defender":{"chest":0.12,"left_forearm":0.04}}`.
Omitted parts use their reference radius. Allowed parts are head, neck, chest, belly,
hips, and left/right upper_arm, forearm, hand, thigh, shin and foot (e.g. left_hand).
Without `--scaled-reference`, sizes select only file data; neither rig is resized. In scaled mode omitted radii scale
with measured reference height, while the supplied `--radii` values remain absolute metres.

In `--scaled-reference` mode the scanner also reports the deepest excessive capsule envelope below the global mat
plane (y = 0), at most one peak per outcome and wrestler. It reports the sampled time, part, raw depth and allowance.
The allowance is 3 cm, plus that foot's ordinary rounded bind-capsule padding where relevant. A raised or corner-perched
pose is not a floor fault merely because it is airborne; this metric does not check ropes, actual mats or turnbuckle
contact. A capsule warning remains advisory, not proof of mesh penetration, and never changes readiness.

These are advisory estimates for reference builds, not mesh tests. They cover head, neck, trunk, hips, arms, legs,
hands and feet, not fingers, hair, gear or props; they do not test the actual ring or ropes. Motion between samples can
be missed. No warning does not certify a move; warnings do not make `move:check` fail. Invalid files/arguments do exit
nonzero.

### Model-aware clipping for the editor

At model load in the bind pose, call `measureBody(skeleton, bodyMeshes, vectorFactory)` in
`src/scenes/three/fromFile/measureRadii.ts`. Pass body meshes only; gear and hair can bias radii.
The measurement uses each vertex's skin weights and distance in world metres to its body-part
joint axis. It uses a weighted 90th percentile, ignores influences below 0.25 and deduplicates
positions. Parts with fewer than 8 distinct vertices or less than 4 total influence weight use
height-scaled reference defaults. Each row exposes its source and sample coverage. Use
`measuredProfile` to turn each man's measurements into independent inputs to `bodyCapsules`;
`clippingParts` returns unique role/id/depth entries for red highlighting. Capsule estimates
are not mesh intersections.

### Inspect contact on the actual posed skin (optional authoring diagnostic)

A capsule can appear to overlap at the named impact while the actual strike arm is still visibly short.
For example, the old Running Lariat reported approximately 3.3 cm of capsule overlap at 0.770 s,
but its sampled forearm-to-upper-chest/neck vertices on Kojiro and Tane were 8.09 cm apart.
Use `tools/moves/skinProximity.ts` in a temporary actual-model pose/render script to check this.
It is not loaded by the game or required by `move:check`. No browser or WebGL is needed for the
measurement itself.

After loading/cloning the real skinned models, preparing the normal `Skeleton` objects and running
`rosterMeasurements`, sample the same result/time using the existing `filePlayback` workflow.
For instance, in a script under `tools/moves/` with the loaded `men`, validated `move` and `hit`,
and the corresponding actual Three body meshes `attackerMeshes` and `defenderMeshes`:

```ts
import { filePlayback } from '../../src/scenes/three/fromFile/matchPlayback';
import { samplePosedRegion, skinProximity } from './skinProximity';

const player = filePlayback(men, move, hit);
player.draw(770); // milliseconds; both posed meshes must share the same world-metre coordinates
const first = samplePosedRegion(
  { role: 'attacker', model: 'Kojiro Sakamoto', part: 'right forearm', bones: ['lowerarm_r'] },
  attackerMeshes
);
const second = samplePosedRegion(
  { role: 'defender', model: 'Tane Whakatau', part: 'upper chest/neck', bones: ['spine_02', 'spine_03', 'neck_01'] },
  defenderMeshes
);
console.log(skinProximity({ move: move.id, outcome: hit.id, pose: 'impact', seconds: 0.77 }, first, second));
```

Collect only the relevant visible `SkinnedMesh` objects from the actual loaded/mapped models; update their
world matrices after posing, and exclude gear, hair, props and other irrelevant geometry where possible.
Use the actual model identifiers and named bone groups (for a different strike, change the region and time).
The utility uses a strict combined skin influence above 0.55, deduplicates exact seam positions,
requires at least eight distinct vertices per region, and reports the nearest **discrete vertex pair** in
world metres with both positions, model/role/body-region/bones, coverage and the sampled moment.
Missing or low-coverage regions are `unknown`, not zero distance or a reference fallback.

The nearest sampled distance is unsigned. It is not exact closest triangle distance, contact normal,
signed penetration depth, or evidence that the skin is not intersecting. Vertex density, rig weights,
occlusion, pose and mesh choice all matter, and model clothing can bias the result. Always compare the
actual visible impact and nearby frames from both angles. Run only for selected authoring moments,
not every game frame, and never auto-promote a move on this number alone.

## What is in a file

| Field           | What it is                                                                       |
| --------------- | -------------------------------------------------------------------------------- |
| `id`, `name`    | File name, and what the player sees                                              |
| `category`      | Menu group                                                                       |
| `status`        | `draft` is hidden from matches                                                   |
| `rules`         | Cost, when it is allowed, damage                                                 |
| `results`       | For `hit`, `miss`, `blocked`: poses, impact, where each man ends, holds, weapons |
| `sizeOverrides` | Changes for particular sizes, such as a small man lifting a huge one             |

Every field is always written. Nothing is carried over from an earlier pose, so any pose can be read on its own.

## Space

The move is written once, from the attacker's side. The game mirrors it.

- `forward`: from the attacker towards the defender, in metres. 0 is midway between them at the start.
- `up`: metres above the mat.
- `right`: to the attacker's right as the move starts.

Usual start: attacker hips `forward -0.35, up 0.95, facing 0`; defender hips `forward 0.35, up 0.95, facing 180`.
A man facing back has his right on your negative `right`, so his left foot is at `right +0.18`.

All numbers are written for a medium man, about 1.80 m tall with hips at 0.95 m standing. The game scales them to
the two real men.

### Measured from the corner

Every place says what it is measured `from`. `start` is the mark above. `corner` is the post of the turnbuckle in use:
the one behind the attacker for a `diving` move, the one behind the defender for `toprope`. The game picks which real
corner that is. `forward`, `right` and `up` point the same ways; `up` is still above the mat. The top turnbuckle pad is
at `forward 0, up 1.30`, so a man perched on it has hips near `from corner, forward 0.1, up 2.1`. Use `corner` while
he is on it and `start` once he has left for the target.

## Who starts where

| `category` | Attacker at the first pose                  | `rules.foe`                  |
| ---------- | ------------------------------------------- | ---------------------------- |
| `diving`   | Already on the turnbuckle (`from` `corner`) | Usually `down` or `standing` |
| `toprope`  | On the mat; climbs to the defender          | `on_top_rope`                |
| `running`  | On the mat, standing; runs during the move  | As the move needs            |
| Others     | On the mat, next to the defender            | As the move needs            |

Positions, for `rules.foe` and the two `...Ends` fields: `standing`; `turned_away` (on his feet with his back to the
other man); `down` (on the mat, face up or down, also a man covering or pinning); `on_top_rope` (up on the
turnbuckle, never just "on top of" the other man).

`moves/top_rope_splash.json` is the worked example.

## Holds and pins that stay on

Set the result's `heldPose` to the pose where it is fully locked in. The game plays up to it and stays there until the
match says he escapes or gives up, then plays the poses after it: the release. So a hold always has at least one pose
after `heldPose`. Contacts that should last while held run from or before that pose to it or after. A `hold` move must
have one on its hit. An authored pin can use a held pose too; `moves/roll_up.json` is currently an unposed Draft,
not an example. `moves/camel_clutch.json` is the worked example.

On a submission hit (`category: "hold"`) you may add the optional `heldLoopFrom`: the name of an
already-locked pose strictly after impact and before `heldPose`. Keep the grips and support through this small interval,
ideally a gentle relax-to-wrench motion over a few tenths of a second. The game reaches `heldPose` as before. When a
wrench, escape effort or tap triggers strain, it animates backward through the interval to `heldLoopFrom` and forward
again to `heldPose`, at a bounded redraw rate, then stays still while waiting for input. Slow frames may skip intermediate
poses to keep the cycle within the action window rather than delay another turn. It does not replay the entrance,
impact or release and does not apply extra damage. **Do not animate the defender tapping or visibly giving up in the normal hit, held pose or wrench loop.** Those common poses also play when the defender merely resists; the game decides submission separately. Keep the ordinary held/strain animation neutral and connected, and the release separate. Letting go during a wrench continues from the displayed pose through
the held pose into the release once; exceptional scene cancellation still stops immediately. Omit the field for the
original static hold and strain shake. In the editor, choose the named key under Outcome metadata → Wrench loop start;
preview its poses by scrubbing the interval. This is action-driven, not a constantly running idle animation.

## A man in a pose

- `hips`: where the middle of him is. About `up 0.95` standing, `0.65` crouched, `0.12` lying.
- `facing`: the way his front points, turned about the vertical.
- `pitch`: the whole body tipping towards his own front. `0` upright, `90` face down, `180` upside down, `270` flat on
  his back. Angles are travelled as written: `0` to `270` goes through upside down, `0` to `-90` falls straight back.
- `roll`: tipping to his own right.
  The body is placed at the hips, turned by `facing`, then tipped by `pitch`, then by `roll`.
- `chest.bend` folds at the waist, `chest.side` leans, `chest.twist` turns the shoulders.
- `head.nod` puts the chin down; `head.turn` looks right.
- `leftHand`, `rightHand`: `shape` (`open`, `fist`, `grip`), a `target`, `palm` and `elbow`.
- `leftFoot`, `rightFoot`: a `target`, which part `touches` it (`sole`, `toes`, `heel`, `instep`), `slides` and `knee`.

`palm` and `elbow` are directions in the man's own chest directions (`forward` his front, `up` his head,
`right` his right), and `knee` is the same measured from his hips. Each may be `null`. Elbows and knees are worked out for you: state them only when they bend wrongly. For "natural" write `null`, never
all zeros.

A `relaxed` hand or foot, and the head of a tipped-over or upside-down man with `nod` and `turn` both 0, is loose: it hangs towards the mat, lags behind fast
movement and flops on impact. To keep a limb stiff or pointed somewhere, give it a `space` or `body` target.

### Targets

| `kind`    | Means                                 | Example                                                                     |
| --------- | ------------------------------------- | --------------------------------------------------------------------------- |
| `relaxed` | Hangs or stands naturally             | `{"kind": "relaxed"}`                                                       |
| `space`   | A place in the ring                   | `{"kind": "space", "from": "start", "forward": 0.4, "up": 0, "right": 0.2}` |
| `body`    | On a part of a man, whatever his size | `who`, `part` and `offset` from the middle of the part                      |
| `ring`    | On a rope, post, turnbuckle or apron  | `part` (such as `far_top_rope`) and `offset`                                |

A `body` offset is in that part's own directions: `forward` out of its front, `up` towards the head end, `right` to
that man's right. `{"forward": -0.12, "up": 0, "right": 0}` on `upper_back` is behind the back, not inside it.

**Grabbing and letting go:** a hand is on a pose's target at that pose's time. Between two poses it travels from one
target to the next. A grip that stays is the same `body` target in each pose; to let go, give the next pose another
target.

Prefer `body` for every grip and strike. It is what makes one move fit big and small men.
To keep a foot planted, give it the same `space` target in both poses. To take a step, add a pose where that foot is
lifted (`up` above 0), then put it down. A foot that moves along the mat without lifting is an error unless its
`slides` is `"yes"`. This is measured from where the foot first came down, for every pairing of sizes. Changing
`touches` (rolling from sole to toes, turning on the ball of the foot) may shift it up to 30 cm.

## Holds, supports and pins

A target says where one hand or foot goes. `contacts` say what else must stay touching, between two named poses:
a forearm under a thigh, a chest on a chest, shoulders on the mat, weight on a turnbuckle.

```json
{
  "id": "scoop",
  "hold": "support",
  "who": "attacker",
  "part": "left_forearm",
  "against": {
    "kind": "body",
    "who": "defender",
    "part": "right_thigh",
    "offset": { "forward": 0, "up": 0, "right": 0 }
  },
  "fromPose": "load",
  "toPose": "apex"
}
```

`against` may also be a `ring` part, or `{"kind": "mat"}` (a pin is `upper_back` on the mat).

## Weapons

A `props` entry says who holds which item, with which hand, from which pose to which, and `angles`: which way the item
points at chosen poses (a chair raised behind the head, then swung down). In the move editor, use **Scene → Held prop spans** to add or edit these spans and their named direction angles, or delete a span. No hand-written JSON is required. The direction components use the holding wrestler’s chest axes; the form changes the prop metadata, not the hand pose. Inspect the held item on the actual model, and keep pose targets/contact rules aligned.

## Outcomes

Each result says where both men end (`attackerEnds`, `defenderEnds`) and its `impact`: the pose and sound, or `null`
when nothing connects. Damage is only ever done by the impact of a hit. The authored sound is used once at that
moment, including on a miss or block. Until there are dedicated rope and whoosh recordings, rope uses a quieter,
lower-pitched hit and whoosh uses the existing miss cue. A miss or block with no impact retains the ordinary
outcome sound.

## What the checker does and does not catch

It checks that every field exists and is in range, names and time order make sense, nothing is below the mat and feet
do not slide by accident. It does **not** fail on bodies passing through each other or hands that cannot reach.
The separate `pnpm move:clips` and editor clipping warnings estimate body capsule overlaps, but do not prove that
hands can reach, contacts line up or the real meshes clear. Inspect both men throughout the move.

## Time

`seconds` counts from the start of the move and the first pose is at 0. `ease` says how the men arrive at that pose:
`smooth` (default choice), `steady`, `speed_up` (falls, blows), `slow_down` (lifts, landings), `snap` (no travel).

Inserting an editor step between two keys samples the pose at that time and uses the later key's ease for the
new incoming segment. The later key keeps its own ease. Steady motion (and snap timing) can retain the same
interpolated scalar path; nonlinear eases start again on the two shorter spans, so the motion between keys may
change even when the inserted pose itself matches the sampled moment.

## Posting

The man being lifted normally helps: a hand on the lifter, a small jump, his body held tight. Pose that. Only a
knocked-out man is dead weight, and then he folds at the waist, knees and neck, which is a different move.

## Fixing a move

| Complaint                  | Change                                                                           |
| -------------------------- | -------------------------------------------------------------------------------- |
| Too slow or floaty         | Bring `seconds` closer around the impact; use `speed_up` into it                 |
| No weight to a lift        | Add a `load` pose: hips low, chest bent, before the lift, and give the lift time |
| Passes through the other   | Move `hips` apart, or raise the carried man at the pose where it happens         |
| Hands miss                 | Use a `body` target                                                              |
| A limb twists              | Set that `elbow` or `knee` direction                                             |
| Feet slide                 | Same `space` target in both poses                                                |
| Snaps through a wrong turn | Check `facing` and `pitch`: angles go the long way if you write them that way    |

## Sizes

One file should fit everyone. Add to `sizeOverrides` only for a pairing that looks wrong: name the `result`, `pose`
and `who`, the `attackerSize` and `defenderSize` (`small`, `medium`, `huge`), and give that man in full.

### Wrist and fingers (optional)

An individual hand can add `"articulation": {"flexion": 25, "deviation": -10, "curl": 0.35}`.
The two angles are degrees relative to that posed forearm and hand: positive flexion bends
toward the palm (−75 to 75); positive deviation bends toward that hand's thumb (−30 to 20).
These are authoring limits, not a medical model. A zero angle is neutral.
Curl is optional, from open (0) to fist (1); omit it to use the named shape's finger curl.
`palm` chooses wrist roll about the hand's length; it is not a world rotation or an Euler triple.
The solver rolls first, bends second, deviates last, then reaches with the palm centre.

When both ends include articulation, interpolate the local angles with the usual easing and take
the shorter palm-roll arc. With one articulated endpoint, blend legacy solved arm quaternions
toward the articulated solution; this is not a per-sample interpolation of each angle from zero.
Curl follows its eased value, using the named shape when no explicit curl is supplied. Without
articulation at either end, existing hand posing is unchanged. Seeking does not depend on the last frame displayed.

For a size-pair correction use an existing `sizeOverrides` entry at the named pose; the
replacement wrestler pose must still be complete. An override can change only the _value_ of
one hand while retaining all other fields. No model-ID-specific or arbitrary path patches are
part of the runtime format. Authoring tools may derive that whole typed hand from a shared
movement and bake the existing override; model fit still comes from the measured skeleton.

See [move-tree.md](move-tree.md) for the optional inherited source format and deterministic compilation into this explicit format.

### Independent head tracks (optional)

A result can optionally contain `headTracks`, separate from its shared body
pose clock. This first slice supports the two explicit scalar channels
`head_nod` and `head_turn`. It does not introduce arbitrary property paths,
a second runtime format or implicit layer precedence.

```json
{"id":"watch_opponent","kind":"head_turn","who":"attacker","keys":[
  {"seconds":0,"ease":"steady","value":0},
  {"seconds":0.25,"ease":"speed_up","value":30},
  {"seconds":1.5,"ease":"steady","value":0}
]}
```

The example assumes the outcome ends at 1.5 seconds. The angular values are
degrees in the same local head convention as ordinary poses. Nod is bounded
−75 to 75; turn −80 to 80. The first key is exactly zero seconds, the last
exactly the outcome ending, and each track has 2–10,000 strictly increasing
keys. Each incoming key specifies its own easing, sampled independently of
the body. Seeking to the same time gives the same result; no frame-history
dependency is added.

A track exclusively owns that actor's named scalar at all times. Duplicate
owners or IDs and nonzero competing values for that field in base poses or
size-pair overrides are rejected. Zero legacy values are neutral placeholders.
The other scalar can remain body-keyed. The tracked actor's head is treated as
authored instead of receiving automatic loose neck swing, even where the
tracked value is zero. Other actors and limbs retain their existing behavior.
Omitting the optional tracks takes exactly the original pose path.

This is an opt-in source-format and sampler capability, not a new editor mode.
Whole-tree compilation and ordinary complete JSON copy/export preserve the tracks.
The shared-clock transition planner and segment/piece extraction refuse tracked
outcomes, rather than silently dropping channels or approximating a seam. The
flat editor and detached-draft opening also refuse tracked documents until
independent timeline editing exists; use the typed JSON schema and checker
directly, and revalidate after changing outcome duration. Existing moves are not migrated,
and structural success is not physical or visual approval.
