# Experimental choreography contact solver (#867)

This is an **offline local alignment prototype**, not a physics engine, runtime IK
replacement, contact certificate, automatic move editor, or Ready gate. Its only
output is candidate controls plus residuals, never modified game data.

## Contract

`src/choreography/contactSolver.ts` has no Three.js, game or wrestling imports.
A caller supplies ordered scalar controls (metres, degrees, radians or unitless),
initial values, independently enforced finite min/max and initial step; a
deterministic evaluator maps those controls to named 3D anchors in one common
world frame. A grip, floor anchor, dancer hand, rigid bat handle or moving speedbag
is just two anchor names and an optional world-space offset. The evaluator owns
forward kinematics and may omit unavailable anchors.

Every contact returns signed delta, magnitude in metres, tolerance and
`satisfied`, `unmet` or `unknown`. Hard constraints precede soft ones; within
each category lower numerical priorities precede higher. For each priority,
minimize max tolerance violation first, then stiffness-weighted squared excess.
Use higher priority for immutable plants; tolerated movement within a supplied
plant tolerance is explicit. Contacts sharing a priority may trade their
violations, so inspect every residual. Soft objectives never override hard
constraints. Overall status refers to hard contacts, not a style verdict.
Missing hard evidence is unknown, and a trial cannot replace a measured anchor
with a missing one. The search never leaves allowed scalar limits or implicitly
moves an actor. It uses deterministic coordinate pattern search and step
halvings, with an exact evaluator-call cap and a refinement cap. An unmet result
means only the selected search did not satisfy all required constraints; it is
not a proof of global infeasibility. Limits are caller-supplied control limits,
not automatic anatomical joint limits. Return controls must be re-evaluated by
the caller before use; the evaluator may have been called on a rejected trial.

`tools/moves/choreographyContactAdapter.ts` reposes existing Skeletons before
applying caller-supplied world-axis angular offsets (degrees) in declared order.
It has no dependency on a particular move. `contactCamelExample.ts` adds a
separate Camel Clutch experiment. No changes to Skeleton, runtime poser,
pose-file format or existing Ready moves.

## Measured examples

Headless CPU, Node 24, Three 0.170.0, one run each (not a mobile benchmark). Actual
asset source SHA256s are Kojiro
`9991fdf3c4a0a212537060793b1bd1fac99d8d158df500dc6823f34bcee7567e` and Tane
`bacdcb5b2107ca306e1dbbebc89982471d5246eba392b4f9daa92ca0d037cfbe`.
Camel Clutch exact source JSON SHA256
`253c9d3647996af75f7878d81b31a5bf602496144324229d6fbac0071ba0423e`,
hit `hold` key 1.48s.

| Probe                                         | Initial  | Final           |
| --------------------------------------------- | -------- | --------------- |
| Left palm → authored shoulder capsule target  | 27.83 cm | 3.06 mm         |
| Right palm → authored shoulder capsule target | 28.63 cm | 12.86 mm        |
| Four attacker ankle/ball anchor deltas        | 0        | max 0.000081 mm |

The deliberately misaligned starting control is +/-18° shoulder yaw. The
unperturbed original anchor residuals were already 22.89/23.86 cm. With only
±24° permitted yaw corrections, the prototype reaches those residuals and
correctly returns unmet. Adding permitted forward/up hip displacement enables a
solution: +0.16 m forward, −0.16 m up, both yaw offsets zero, 28 evaluations,
16.85 ms on loaded model pair (1.53 s load). Required palm tolerance 35 mm; plant
anchor tolerance 5 mm. Four plant anchors match their original positions to
reported numerical precision. The attacker body shift is intentional and
bounded; defender motion is fixed. The actual Three Skeleton is used, including
bind-time measured surface profile; the two-bone game IK keeps limb lengths
instead of stretching bones.

**Important:** these are palm-centre / capsule-target and ankle/ball **anchor
residuals**, not sampled mesh proximity, floor collision proof, balance, load
support, anatomical range certification or a visually approved Camel Clutch
revision. Lowering hips may cause other collisions; #854 measured geometry and
reviewed articulation constraints must validate a candidate separately. The
existing move is not changed, and no attempt is made to preserve a full clip's
continuity from this individual static key.

Unrelated rigid prop example: a 0.6m bat with two handles, fixed hands at a target
translation 0.2m and yaw 30°, and a separate unmoving foot/floor anchor. Bounded
search reached both contact distances ~2.8e−17 m, foot zero, 15 evaluations,
1.60 ms. Constrain forward travel to max 0.06m: explicit unmet,
both residuals 0.14m, foot zero, 33 evaluations (1.00 ms). Tests also cover
missing observations, priority conflict, exact repeated results, malformed
inputs, cap and reference-skeleton adapter.

## Library comparison and choice

- **Existing game two-bone solver** (`src/data/moveFile/vec.ts: bend`) performs
  a length-preserving analytic solution per limb, clamps reach and takes a pole.
  Retain it as the evaluator for this game, rather than recoding arm kinematics.
  The existing pair poser repeats limb solves twice but doesn't optimize body
  controls jointly or expose residuals.
- **Three CCDIKSolver** (pinned 0.170.0,
  [official source](https://github.com/mrdoob/three.js/blob/r170/examples/jsm/animation/CCDIKSolver.js)):
  useful for a single SkinnedMesh bone chain. Its target, effector and links are
  indices in that Skeleton, with per-link angular constraints and finite
  iterations. It sequentially updates those IK chains, not actor/prop/ground
  closure constraints across arbitrary separate skeletons. The existing
  Skeleton adapter would need different bone-index and shared target plumbing.
  No runtime replacement or benchmark on individual limbs was necessary here.
- **closed-chain-ik** 0.0.3 (Apache-2.0,
  [upstream](https://github.com/gkjohnson/closed-chain-ik-js)) is the actual
  released npm name. It has generalized Euler/translation DOFs, closure goals,
  min/max limits and damped least-squares. Verified in isolated npm install
  with Three 0.170.0 and urdf-loader 0.12.2. Bare Node import fails (no main or
  exports); the declared public module entry fails on Three 0.170.0 because
  helper imports `BoxBufferGeometry` removed from current Three. Direct
  internal numeric core files work headless: on the identical two-point rigid
  bat, CONVERGED with ~0.081 mm each residual (4.55 ms), constrained 0.06m
  travel STALLED with ~0.140m each (1.11 ms). The rotation sign in the library
  is the opposite of our planar yaw convention. It is a meaningful candidate
  if a compatible maintained release or supported public core API is
  available. Do not import undocumented internals or pin older Three in the
  game just to force a dependency. Its worker uses SharedArrayBuffer per
  upstream, so never assume phone support. It also requires a new tree of
  Link/Joint/Goal objects, not our existing poser callback; priority/plant
  residual evidence still needs an adapter. These single-run timings do not
  establish overall superiority; the two-control pattern-search scope is
  intentionally tiny and cannot substitute for full closed-chain IK.

## Reproduction

`pnpm exec vitest run tests/contactSolver.test.ts` exercises synthetic prop and
the stand-in rig. Actual receipt used the already independently reviewed #854
headless model loader at PR #864 head
`dadf17685adbfc3832fb4a32aa1f982565c37f8a`. Once that loader is on the same
checkout, run a disposable entry file under `tools/moves/` (no persistent
dependency or build artifact is necessary):

```ts
import { readFileSync } from 'node:fs';
import { readMove } from '../../src/data/moveFile/check';
import { physicalModel } from './physicalModel';
import { camelContactExample } from './contactCamelExample';

const parsed = readMove(JSON.parse(readFileSync('moves/camel_clutch.json', 'utf8')));
if (!parsed.ok) throw Error(parsed.problems.join(';'));
const [a, b] = await Promise.all([physicalModel('kojiro-sakamoto'), physicalModel('tane-whakatau')]);
const start = performance.now();
const result = camelContactExample(parsed.move, { attacker: a.skeleton, defender: b.skeleton });
console.log({ elapsedMs: performance.now() - start, ...result, controls: Object.fromEntries(result.controls) });
```

Bundle that entry with esbuild, `--platform=node --format=esm --packages=external`,
to the local repository root and execute with Node. During this isolated PR
the exact #864 loader was copied temporarily (then removed), preserving
same-module bind-profile caching. It is deliberately not duplicated here.
