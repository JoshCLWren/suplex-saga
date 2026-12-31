# Independent choreography tracks, author-time only

The generic track registry is separate from the named pose/section resolver.
It checks explicit actor/channel ownership, unique track IDs and key IDs,
finite strictly increasing seconds, and nonempty source identity. It preserves
each track's authored easing and times, copies payloads, and sorts by stable
track ID; no filesystem, rig, wrestling roles, or arbitrary field paths.

A channel is an atomic type, not a property patch. For example, a solo dancer
can have a numeric turn channel and a ribbon cue channel with different timings.
Two tracks cannot own the same channel of the same actor. There is currently no
implicit layer priority, additive blending, resampling or automatic correction.
A source identity is an explicit label; a future resolver can emit a richer
source map from the named graph instead of inventing provenance at playback.

The current wrestling adapter can divide an ordinary outcome into two whole
actor-pose channels, or six channels (body, left hand, right hand for each
actor). Whole typed hand values retain targets, shapes and optional wrist
articulation; ordinary Move size overrides remain unchanged. The adapter
reassembles the stored result metadata and invokes the existing Move checker.
An empty unmodified draft outcome stays empty. The running lariat and heavy
forearm tests demonstrate exact round-trip equality, not just successful parse.

**Important:** game playback currently interpolates both actors with the same
key boundaries and easing. It cannot exactly represent independently spaced
hand keys or a different easing for just one joint. The strict adapter refuses
any mismatch in key identity, seconds or easing. It does not silently insert
samples or change animation semantics. Independent tracks become more useful
once a future runtime deliberately supports separate channel interpolation;
that runtime will need new physical and visual evidence.

No new runtime format or published move changes in this slice.
