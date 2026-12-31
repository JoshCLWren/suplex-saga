# Dry-run contact correction proposals (#890)

The generic `dryRunCorrection` wrapper accepts the existing bounded contact
solver problem and a domain-specific **in-memory** candidate materializer. It
does not alter runtime pose data, call a persistence service or write any
source. Unmet/unknown hard contact residuals never reach the materializer.
An unchanged starting solution is explicitly reported. A materializer that
cannot produce a source-safe result returns unknown. Any proposed correction
is always tagged `applied: false`, `requiresAuthorAcceptance: true`.

The wrestling adapter `proposeMoveContactCorrection` selects an outcome and
resolved key/occurrence from the tree provenance map, reports inherited pose
ID, inclusion path, exact field owner definition/location, and uses the existing
`editSource` scoped occurrence transaction against the caller's expected
source revision. Its first supported variables are **explicit permitted world
metre translations of one actor's authored hips**, along selected axes. The
file's scale conversion follows the existing poser, including corner-height
units. No implicit body-part edit, wrist/leg length change, library mutation,
or whole shared definition overwrite. Chosen hands must already have authored
body targets; size-specific edited-role overrides are explicitly unknown
rather than silently overridden. This narrow slice makes no promises about
arbitrary joint corrections.

Each evaluation uses the actual deterministic `filePlayback` full timeline
cursor at the exact selected key. The palm-centre to authored measured
capsule-surface target distance is the anchor objective. All explicitly
targeted non-sliding feet on both roles are protected at the key by two
higher-priority anchors (ankle and ball); no "release plant" option or inferred
movement. Explicit bounds/tolerance and fixed solver budget apply. Unreachable
means this bounded search could not satisfy required contacts, not a global
proof. No control is written when the solver is unmet/unknown. Proposal is
materialized only in a cloned source bundle through existing strict reader and
local edit transaction, checked to change exactly the requested occurrence.
Returned candidate is Draft. Other outcomes and shared definitions/libraries
remain unchanged. Existing title/ID/Ready source remains unmodified. Original
model pose is restored after evaluation and geometry probing. An author must
review/accept the candidate and choose an explicit new Draft save; **this tool
has no apply or save command**.

`proposePhysicalCorrection` separately checks the original and candidate key
on actual source-quality model geometry using the existing physical scanner
(including proper triangle crossing witness) and sampled hand/target skin
regions. This evidence is unsigned surface proximity; not load support, signed
penetration or a visually approved animation. Same-actor overlapping region
masks cannot prove contact. Missing geometry/unsupported evidence stays
unknown, even when the anchor solver reports satisfied. Floor or named contact
failure remains failure independently of improved hand anchor residuals.
Focused key only; other keys, neighboring dynamics across the edited key,
continuous collision, props/ring and other model castings require validation.
A candidate with measured physical failures is available only for human
inspection and further correction, not automatic adoption. Physical acceptance
is never established by this tool.

## Reproduce actual example

Run from the repository root. One library file in this CLI example; API accepts
multiple explicitly supplied libraries. Example request (save to a disposable
file outside source):

```json
{
  "selection": { "outcome": "hit", "key": "hold" },
  "role": "attacker",
  "hands": ["leftHand", "rightHand"],
  "limits": [
    { "axis": "forward", "min": -0.1, "max": 0.28, "step": 0.04 },
    { "axis": "up", "min": -0.2, "max": 0.08, "step": 0.04 }
  ],
  "contactTolerance": 0.035,
  "plantTolerance": 0.005,
  "maxEvaluations": 120,
  "maxRefinements": 6
}
```

```sh
pnpm exec esbuild tools/moves/contactProposal.ts --bundle --platform=node --format=esm --packages=external --outfile=node_modules/.cache/contact-proposal.mjs
node node_modules/.cache/contact-proposal.mjs move-trees/examples/camel_clutch.tree.json move-trees/examples/camel_clutch.library.json kojiro-sakamoto tane-whakatau /tmp/contact-request.json > /tmp/contact-report.json
```

JSON includes source paths/revision SHA256, exact selected model IDs/hashes,
inherited field owner and path, initial/final anchor residuals and controls,
candidate occurrence edit and in-memory source/Draft/receipt if satisfied, and
before/after selected-key geometry. Exit 1 measured candidate failure or
unmet required anchors; 2 unresolved/unavailable physical evidence. No exit 0
physical certification exists in this first slice. A nonzero exit with JSON
receipt is useful evidence, not a failed tool or Ready gate. Preserve the
original source revision and use explicit scoped source edits after approval.

## Actual scratch candidate: Camel Clutch, hit/hold (1.48s)

Source bundle revision SHA256
`b3d774e8f0fbc9210d478c0e7b0f10630fad387f33c35c137500e0c27271a712`.
Tree SHA256 `59abf2f3b394d30160c0371f40522627e9d15a939c964c894869ae89471415f7`,
library SHA256 `45122c8ca228c7f09d62439d04c17874a492e44d3f054c73841217ba6e3186da`.
Verified original tree compilation deep-equals the existing Ready move.
Kojiro source GLB SHA256
`9991fdf3c4a0a212537060793b1bd1fac99d8d158df500dc6823f34bcee7567e`;
Tane source GLB SHA256
`bacdcb5b2107ca306e1dbbebc89982471d5246eba392b4f9daa92ca0d037cfbe`.

Occurrence path hit timeline ordinal 3, `hold`, references `hit_hold`.
Attacker atomic hips owner `hit_wrench_relaxed`, embedded tree. The 16 solver
evaluations find +0.16 m forward and −0.16 m up (no hand or leg edits). Proposed
inherited `local_override_1` (base `hit_hold`) replaces only attacker hips
`{from:"start",forward:0.04914027696051099,up:0.3023514961569434,right:0}`
in that occurrence. Original definitions and library still exact. Original
hips forward −0.12, up 0.47 (file reference frame). Full CLI on loaded actual
hardware-less CPU environment approximately 6.5 seconds including models and
two physical scans, not an interactive/mobile latency claim.

| Measured at selected key                |     Original |    Candidate |
| --------------------------------------- | -----------: | -----------: |
| left palm → authored target anchor      |     23.29 cm |      7.09 mm |
| right palm → authored target anchor     |     24.10 cm |     15.30 mm |
| max of four protected ankle/ball deltas |            0 |  0.000081 mm |
| left hand → shoulder sampled skin gap   |     12.86 cm |     1.039 cm |
| right hand → shoulder sampled skin gap  |     12.22 cm |      2.34 mm |
| defender visible floor penetration      | **16.44 cm** | **16.44 cm** |
| authored seat contact gap               | **31.88 cm** | **13.47 cm** |

Hand anchors and sampled contact thresholds improve/pass. Physical receipt
remains **FAIL**: defender floor penetration remains above 3 cm, seat gap
remains above requested 3.5 cm, proper crossings present both times with
unknown intent/depth (original world point [0.20714,0.27577,−0.34092],
candidate [0.43145,0.39671,0.19176]). No support or collision-free/visual
approval. This candidate is deliberately not applied, written, promoted or
rendered as a good move. Next correction needs separately permitted defender
position and seat/support constraints followed by full clip and actual
visual validation.

Tests verify generic unreachable and missing anchors do not materialize,
source revision conflicts and absent variables fail safely, selected occurrence
is the only changed key, other outcomes and libraries unchanged, original
Ready status remains untouched and actual source-quality physical failure stays
visible despite improved local anchor residuals.
