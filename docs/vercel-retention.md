# Suplex Saga Vercel allowance protection (#698)

The existing `suplex-saga` static project is the only deployment target. Keep
`git.deploymentEnabled` restricted to main; no agent preview builds, additional
project, workflow, paid service or ComicPile change.

## Cache policy

The stage copies the existing runtime assets (excluding authoring-only parts and
Quaternius sources) and stages the editor once, sharing the same wrestler URLs.
These byte-addressed production URLs are safe for one-year browser caching:

- Native source-quality GLBs, with their own SHA-256 prefix in the basename.
- Gym/referee projection PNGs, whose final hash is the PNG's own SHA-256 prefix.
- Generated gym ring layer PNGs, likewise hashed from their own bytes.

The staging guard checks the actual bytes of these files against their last hash
before publishing. On December 30, 2026 all 13 matching source-quality/ring
files matched. In contrast, the source-quality portraits' hash is that of the
GLB, **not** the portrait; numbered packs, fonts, HTML, editor scripts/CSS,
game bundle, catalogue and move JSON keep revalidation. Other static files use
Vercel's defaults. This changes neither files nor model/texture resolution.
Previously immutable files must never be overwritten; changed bytes get new
names. The separate test fixture deliberately changes a file under its old
name and staging refuses it.

Production HEAD receipts before this change: `/dist/bundle.js` returned HTTP
200, 29,345,033 bytes, `Cache-Control: public, max-age=0, must-revalidate`,
`x-vercel-cache: MISS`; `/assets/3d/packs/men0.bin` returned HTTP 200,
1,217,085 bytes and the same cache directives. Several other public HEADs
timed out; no full assets or additional gameplay were fetched. After ordinary
reviewed main production deployment, verify HEAD on the actual versioned model,
ring layer and mutable URLs, without requesting the bodies:

```sh
for path in / /editor/ /dist/bundle.js /file-moves.json /moves/body_slam.json \
  /assets/3d/packs/men0.bin \
  /assets/3d/source-quality/kojiro-sakamoto.9991fdf3.glb \
  /assets/3d/ring/gym-ring-base-7bb35f59.png; do
  curl -sSI --max-time 15 "https://suplex-saga.vercel.app$path" |
    grep -iE '^HTTP|^cache-control:|^etag:|^x-vercel-cache:'
done
```

Expect 200, immutable only for the two versioned asset examples, and
max-age=0, must-revalidate for the others. An edge cache HIT alone does not
prove browser freshness or zero billable transfer.

## Retention: read-only until the project is verified

Borrow ComicPile's keep policy, **not** its project/account IDs, secrets, CI,
or deletion capability. The available Vercel connector returned 404
(not_found) on the exact `suplex-saga` project lookup. The actual project ID,
account scope, usage/transfer/storage and current rollback availability remain
unverified. Do not enumerate unrelated projects. Josh can inspect the exact
Suplex project in its own Vercel dashboard and provide its non-secret project
ID and correct account scope through the existing connection. Do not send or
copy a Vercel token in chat.

This checkout contains a dry-run-only planner (no network or mutation code).
Collect a complete paginated deployment inventory for the **pinned Suplex
project** using its own read-authorized Vercel connection. Write a local
snapshot, not tracked in git, with only the fields below. `complete: true`
means all pages were collected; do not set it for partial results.

```json
{
  "complete": true,
  "project": {
    "id": "prj_example",
    "name": "suplex-saga",
    "targets": { "production": { "id": "dpl_live" } }
  },
  "deployments": [
    {
      "uid": "dpl_live",
      "projectId": "prj_example",
      "created": 3,
      "readyState": "READY",
      "target": "production"
    }
  ]
}
```

```sh
node scripts/plan-vercel-retention.mjs prj_example /absolute/path/to/inventory.json
```

The planner refuses mismatched names/IDs, missing/malformed or duplicate rows,
and an unlisted production target. It protects current live production, most
recent other READY production (rollback), nonterminal and unknown states,
unknown targets, and all READY production while a rollout is unsettled.
Candidates are oldest-first known terminal rows only. It does **not** delete
anything, even if an extra command-line flag is supplied.

Before adding any automated cleanup, verify the real project/account and
complete live inventory, actual production alias and rollback candidate.
Re-read exact project/deployments and recompute keepers immediately before each
deletion. Use deployment ID only, never project/account-wide delete; protect
aliased and in-progress deployments, bounded retries on rate limits or server
errors, fail softly after an already successful deploy, and test race cases.
This follow-up is intentionally not wired to CI or authorized to delete
anything today. No retention or quota savings are claimed until live access
and a real dry run are verified.
