# Source-only grounded candidate handoff (#903)

This branch is a reproducible offline candidate, not an approved runtime atlas or PR. The current checked-in official atlas remains unchanged. Run from a complete source checkout:

```sh
CHROME_BIN=/path/to/chromium REFEREE_CANDIDATE_OUT=/tmp/darius-count-candidate.png node tools/roster/referee-count-candidate.mjs
```

The generator loads existing Darius Mistry source GLB and atlas, applies corrected kneel legL `[[.99,.22,.12],[-.3,-.95,.03]]`, corrected SLAP right lower arm `[.60,-.80,.05]`, and actual global skin grounding. Eight count samples are HAND_UP (3), arc 18–23, SLAP (4). Existing Skeleton + wristPalm + articulateWrist operate on that *same* loaded rig. The existing wrist candidate transports normalized palm direction along measured hand axes from final contact. It does not make the palm flat yet; final wrist y.1802585m, middle01 y.09571094, hand skin gap .01725995m, knee skin gap .0015015m, hip y.50711387; final measured palm normal y−.687. Adjacent palm angular change 15.75–20.59°. Correct this real pose toward flatter anatomically plausible contact without scaling or changing support. Preserve approved gait exactly and no binary Git evidence.

No game code changes or generated binary assets in this branch. The integration lane has its own separate source and current actual runtime proof.
