# Suplex Saga Vercel allowance protection (#698)

The existing `suplex-saga` static project is the only deployment target. Josh
changed the retention policy on December 30, 2026: keep only the verified
currently serving production build, removing superseded terminal deployments
before and after the next deploy. Git auto-deployment is disabled; a single
serialized main-only GitHub workflow deploys once. No agent previews, new
project, paid service or ComicPile change.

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

## Active production CI mode (token configured by owner)

On December 31 Josh confirmed the Suplex repository's `VERCEL_TOKEN` is
configured. The committed `git.deploymentEnabled: false` now chooses the retained
GitHub Actions workflow as the single production deployment owner instead of the
interim Git-only release mode. No automatic Git deploys, including previews.
The exact token, project identity, actual inventory and cleanup are first verified
by authenticated CI on main; token contents are never read or displayed in chat
or PR checks. No live deployment or deletion happens before main cutover.

If the authenticated preflight cannot safely run against the verified Suplex
project, restore only `git.deploymentEnabled: { "**": false, "main": true }`
and its config assertion in a reviewed main change. This is the temporary
main-only Git fallback; Vercel's [Git configuration rules](https://vercel.com/docs/project-configuration/git-configuration)
exclude non-main branches. In Git mode the production workflow skips preflight,
build, upload and cleanup before reading deployment secrets. Manual retention
is deferred while Git mode is active. Unknown/malformed configuration fails
closed rather than authorizing a second deploy.

## Production CI and retention (keep only the live build; CLI mode)

The workflow [.github/workflows/deploy-production.yml](../.github/workflows/deploy-production.yml)
uses the production-only pattern from [ComicPile's deployment workflow](https://github.com/JoshCLWren/comic-pile/blob/main/.github/workflows/deploy-production.yml)
and [retention script](https://github.com/JoshCLWren/comic-pile/blob/main/scripts/prune_vercel_deployments.py),
but not its project ID, scripts, account secrets or keep-two policy. Suplex
intentionally keeps **one** serving READY production deployment, not a
previous rollback. This means dashboard instant rollback to a deleted build
will not be available; recovery requires building a good revision again.

On a push to main or manual dispatch on main (no PR, cron, preview or second
deploy path), the workflow waits for the serial deployment slot and checks
out current main. Before any build:

1. Authenticate with the Suplex repository token. Find the exact project by
   pinned non-secret IDs if supplied, or name `suplex-saga` in the fixed
   `joshclwrens-projects` team scope; verify the linked **GitHub repo
   JoshCLWren/suplex-saga (ID 1507788883), production branch main**.
2. Independently resolve `suplex-saga.vercel.app` using the project-scoped
   alias API; require it to agree with the project production target and a
   READY production deployment in **all** paginated inventory rows. The
   public game and editor must still serve before deleting backup builds.
3. Prune terminal superseded deployments by individual deployment ID only,
   oldest first. Protect the live deployment, active previews, unknown
   states, and every positively aliased deployment unless the narrowly
   verified generated main-branch alias can be relocated as described below.
   A verified custom or unknown assigned alias is protected and reported as
   incomplete retention; other eligible candidates are still cleaned and
   a verified release may proceed. Incomplete pages, unsettled/unknown
   production rollout, a newer
   successful unaliased deployment, malformed/mixed IDs, or credential/API
   errors stop the preflight and **prevent deploying**. Revalidate exact
   project, serving alias and all-page inventory just before every DELETE
   and retry; never call DELETE on a project/account, a different project, or
   a current/active deployment. The API may also reject a delete after a
   concurrent alias change; do not override that refusal.

   The December 31 CLI cutover revealed an assigned alias on the superseded
   former live Git deployment. Only the literal generated URL
   `suplex-saga-git-main-joshclwrens-projects.vercel.app` is eligible to be
   relocated to the currently verified READY production. The documented
   [Git branch URL pattern](https://vercel.com/docs/deployments/generated-urls)
   is not alone proof: authenticated deployment-alias inventory must contain
   exactly that alias, old deployment must be exact Suplex READY production
   from main, project-scoped alias GET must identify that old deployment,
   and the exact project-domain GET must return 404 (not a configured custom
   domain). Require no redirect, bypass or routing override, reverify live
   alias and exact public game/editor revision, then use [Assign an Alias](https://vercel.com/docs/rest-api/sdk/aliases/assign-an-alias)
   to rehome that one known generated URL. Re-read primary and generated
   aliases and old deployment alias inventory before individual deployment
   DELETE. Unknown/custom domains, multiple aliases, or other generated
   URLs are preserved; log fixed classifications only, never API bodies,
   protection bypasses, tokens or unknown hostnames. This is not a blanket
   alias bypass. An identity/API/race/inventory error still fails closed.

4. If the same main SHA is already serving, check the public revision and
   skip uploading. Otherwise install pinned CLI/pnpm, pull settings for the
   verified project and build once with existing staging and cache guards.
   An exact SHA marker at `/deployment-revision.json` is generated by the
   stage, with revalidation rather than immutable caching. Revalidate live
   target and prune again if necessary immediately before uploading one
   prebuilt production bundle.
5. Verify that the returned deployment is READY, exact SHA and serving the
   public alias; fetch the small public revision and game/editor HTML,
   then prune the now-superseded former live deployment. Post-cleanup
   failure or retained verified protected aliases are a visible workflow
   warning, not a second deploy or rollback.
   Dispatch again after fixing the blocker; the serving revision dedupes.

An initial rollout caused by the Git cutover could already be active when the
workflow starts, despite the new scalar `git.deploymentEnabled: false`
configuration ([official external-pipeline guide](https://vercel.com/docs/git/external-pipelines)).
The workflow waits a bounded interval for a settled alias and refuses to
deploy on ambiguity. If Git already made the exact SHA live, skip the CLI
upload. No Vercel deployment is started from a PR.

### Setup and first real run

In [Suplex Saga GitHub Actions secrets](https://github.com/JoshCLWren/suplex-saga/settings/secrets/actions),
configure the repository's **VERCEL_TOKEN** directly, using a Vercel access
token scoped to the Suplex project if supported (otherwise the exact Hobby
team, permissions to get/delete its deployments and deploy). Do not paste or
copy tokens in chat, use ComicPile secrets, or add secrets to a PR.
Optional repository Actions variables `VERCEL_PROJECT_ID` and
`VERCEL_ORG_ID` pin the exact Suplex project and team IDs; if absent they are
resolved through the authorized exact name and team scope, then pinned and
passed to the CLI. Never enter ComicPile's project ID. The previous connector
could not read this project; despite the owner-confirmed configured token, live
authorization, inventory and actual storage savings remain unverified until CI
runs its authenticated preflight.

Before enabling the workflow, you can run the authenticated read-only
inventory check locally in a trusted shell with a token already in the
environment, not a command-line token:

```sh
node scripts/prune-vercel.mjs dry-run "$(git rev-parse HEAD)"
```

This lists the current live deployment, protected rows and superseded
candidates; it never calls DELETE. The older offline planner remains
available, requiring a complete project-scoped inventory attestment:

```sh
node scripts/plan-vercel-retention.mjs prj_example /absolute/path/to/inventory.json
```

Its input object has `complete: true`, `project` (id, name and
targets.production), and `deployments` (uid, projectId, created, readyState,
target); do not mark incomplete listings complete. The automated path
verifies the actual alias separately. Missing token, wrong project or unsafe
inventory fails before any new build. No live deletions or actual Vercel
workflow/deployment are claimed by stub tests. Confirm the first successful
CI run contains pre-prune, one verified upload (or exact dedupe), and
post-prune, and check deployment storage in the Vercel dashboard afterward.
