// Single-site retention. Delete only verified individual deployment IDs; the narrowly verified generated main alias may be rehomed.
import { appendFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { aliasDiagnostics, rehomeGeneratedMainAlias } from './rehome-vercel-alias.mjs';
import { deploymentIdPattern, planRetention, projectIdPattern, terminal } from './plan-vercel-retention.mjs';

const PROJECT = 'suplex-saga';
const ALIAS = 'suplex-saga.vercel.app';
const TEAM_SLUG = 'joshclwrens-projects';
const REPO_ID = '1507788883'; // Exact JoshCLWren/suplex-saga GitHub repository.
const api = 'https://api.vercel.com';
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const shaPattern = /^[a-f0-9]{40}$/;
const teamPattern = /^team_[A-Za-z0-9]+$/;
const rowId = (row) => row.uid ?? row.id;
const rowState = (row) => row.readyState ?? row.state;

export class UnsettledError extends Error {}

export class ApiError extends Error {
  constructor(status, method, path, retryAfter = 0) {
    super(`Vercel HTTP ${status} on ${method} ${path}`);
    this.status = status;
    this.retryAfter = retryAfter;
  }
}
const retryable = (error) => error instanceof ApiError && (error.status === 429 || error.status >= 500);
const retryDelay = (error, attempt) => Math.min(60_000, Math.max(error.retryAfter * 1000 || 0, 1000 * 2 ** attempt));

export class VercelClient {
  constructor({ token, projectId, teamId, fetcher = fetch, sleep = wait }) {
    if (!token) throw new Error('Configure the Suplex repository VERCEL_TOKEN secret.');
    if (projectId && !projectIdPattern.test(projectId)) throw new Error('Invalid VERCEL_PROJECT_ID.');
    if (teamId && !teamPattern.test(teamId)) throw new Error('Invalid VERCEL_ORG_ID.');
    this.projectId = projectId || null;
    this.teamId = teamId || null;
    this.token = token;
    this.fetcher = fetcher;
    this.sleep = sleep;
  }

  async request(method, path, params = {}, body) {
    const url = new URL(path, api);
    url.search = new URLSearchParams({ ...(this.teamId ? { teamId: this.teamId } : { slug: TEAM_SLUG }), ...params });
    // Retry GETs only. A DELETE retry must re-check the entire current snapshot.
    for (let attempt = 1; attempt <= 4; attempt++) {
      let response;
      try {
        response = await this.fetcher(url, {
          method,
          headers: {
            Authorization: `Bearer ${this.token}`,
            Accept: 'application/json',
            ...(body && { 'Content-Type': 'application/json' }),
          },
          ...(body && { body: JSON.stringify(body) }),
          redirect: 'error',
          signal: AbortSignal.timeout(30_000),
        });
      } catch {
        throw new Error(`Vercel request unavailable: ${method} ${path}`);
      }
      if (!response.ok) {
        const error = new ApiError(response.status, method, path, Number(response.headers.get('retry-after')));
        if (method === 'GET' && retryable(error) && attempt < 4) {
          await this.sleep(retryDelay(error, attempt));
          continue;
        }
        throw error;
      }
      if (method === 'DELETE') return;
      return response.json();
    }
  }

  async project() {
    const p = await this.request('GET', '/v9/projects/' + (this.projectId ?? PROJECT));
    const link = p?.link;
    if (
      p?.name !== PROJECT ||
      !projectIdPattern.test(p.id ?? '') ||
      !teamPattern.test(p.accountId ?? '') ||
      (this.projectId && p.id !== this.projectId) ||
      (this.teamId && p.accountId !== this.teamId) ||
      link?.type !== 'github' ||
      link.org?.toLowerCase() !== 'joshclwren' ||
      link.repo !== PROJECT ||
      String(link.repoId) !== REPO_ID ||
      link.productionBranch !== 'main'
    )
      throw new Error('Project/team/GitHub link did not match the exact Suplex Saga production target.');
    this.projectId = p.id;
    this.teamId = p.accountId;
    return p;
  }

  async alias() {
    const a = await this.request('GET', '/v4/aliases/' + ALIAS, { projectId: this.projectId });
    if (
      a?.alias !== ALIAS ||
      a.projectId !== this.projectId ||
      a.redirect ||
      a.deletedAt ||
      !deploymentIdPattern.test(a.deploymentId ?? '') ||
      (a.deployment?.id && a.deployment.id !== a.deploymentId)
    )
      throw new Error('Could not verify the exact production alias.');
    return a.deploymentId;
  }

  async deployments() {
    const rows = [];
    let cursor = null;
    for (let page = 0; page < 1000; page++) {
      const payload = await this.request('GET', '/v7/deployments', {
        projectId: this.projectId,
        limit: '100',
        ...(cursor === null ? {} : { until: String(cursor) }),
      });
      if (!Array.isArray(payload?.deployments) || !payload.pagination || !Object.hasOwn(payload.pagination, 'next'))
        throw new Error('Incomplete deployment inventory page.');
      const next = payload.pagination.next;
      rows.push(...payload.deployments);
      if (next === null) return rows;
      if (!payload.deployments.length || !Number.isSafeInteger(next) || next < 0 || (cursor !== null && next >= cursor))
        throw new Error('Invalid or repeated deployment pagination cursor.');
      cursor = next;
    }
    throw new Error('Deployment inventory exceeded pagination bound.');
  }

  async detail(id) {
    if (!deploymentIdPattern.test(id)) throw new Error('Invalid deployment detail ID.');
    const d = await this.request('GET', '/v13/deployments/' + id, { withGitRepoInfo: 'true' });
    if (rowId(d) !== id || (d.projectId !== undefined && d.projectId !== this.projectId))
      throw new Error('Wrong deployment detail identity.');
    return d;
  }

  async aliases(id) {
    if (!deploymentIdPattern.test(id)) throw new Error('Invalid deployment alias inventory ID.');
    const result = await this.request('GET', '/v2/deployments/' + id + '/aliases');
    if (!Array.isArray(result?.aliases)) throw new Error('Missing deployment alias inventory.');
    return result.aliases;
  }

  async delete(id) {
    if (!deploymentIdPattern.test(id)) throw new Error('Must delete an individual deployment ID.');
    await this.request('DELETE', '/v13/deployments/' + id);
  }
}

export async function verifiedSnapshot(client) {
  const project = await client.project();
  const firstAlias = await client.alias();
  const deployments = await client.deployments();
  const plan = planRetention(project.id, project, deployments);
  // Re-read the actual domain and target after pagination. Disagreeing targets mean no writes.
  const lastProject = await client.project();
  const lastAlias = await client.alias();
  const lastTarget =
    typeof lastProject.targets?.production === 'string'
      ? lastProject.targets.production
      : (lastProject.targets?.production?.id ?? lastProject.targets?.production?.uid);
  if (!plan.settled || firstAlias !== plan.live || lastAlias !== plan.live || lastTarget !== plan.live)
    throw new UnsettledError('Production rollout/alias unsettled; no cleanup or deployment allowed.');
  const live = await client.detail(plan.live);
  if (rowState(live) !== 'READY' || live.target !== 'production')
    throw new Error('Serving deployment is not verified READY production.');
  return { plan, live, deployments };
}

export async function waitSettled(client, attempts = 12) {
  for (let i = 1; i <= attempts; i++) {
    try {
      return await verifiedSnapshot(client);
    } catch (error) {
      if (!(error instanceof UnsettledError) || i === attempts) throw error;
      await client.sleep(5000);
    }
  }
}

export async function prune(client, { expectedLive, dryRun = true, expectedSha, initial } = {}) {
  initial ??= await verifiedSnapshot(client);
  const pinned = expectedLive ?? initial.plan.live;
  const verifyLive = (snapshot) => {
    if (snapshot.plan.live !== pinned || (expectedSha && snapshot.live.meta?.githubCommitSha !== expectedSha))
      throw new Error('Production alias changed since the authorized cleanup snapshot; refusing to continue.');
  };
  verifyLive(initial);
  console.log(`Retention: live=${pinned}; ${initial.plan.candidates.length} eligible superseded deployments.`);
  if (dryRun) return { ...initial, deleted: [] };
  const deleted = [];
  const protectedIds = new Set();
  // One candidate at a time, oldest first; bounded retries each require fresh reads.
  for (const id of initial.plan.candidates) {
    for (let attempt = 1; attempt <= 4; attempt++) {
      const fresh = await verifiedSnapshot(client);
      verifyLive(fresh);
      if (!fresh.plan.candidates.includes(id)) {
        if (!fresh.deployments.some((row) => rowId(row) === id)) break;
        throw new Error('Deployment became protected after retention planning.');
      }
      let detail;
      try {
        detail = await client.detail(id);
      } catch (error) {
        if (error instanceof ApiError && error.status === 404) break;
        throw error;
      }
      if (!terminal.has(rowState(detail)) || !['production', 'preview', null].includes(detail.target))
        throw new Error('Deployment is no longer a known terminal target.');
      // A positively aliased deployment is protected except the exact documented generated main-branch URL,
      // which can be re-homed to the verified currently serving production, then rechecked before DELETE.
      const aliases = await client.aliases(id);
      const rehomed = aliases.length
        ? await rehomeGeneratedMainAlias(client, {
            id,
            detail,
            aliases,
            pinned,
            snapshot: async () => {
              const now = await verifiedSnapshot(client);
              verifyLive(now);
              if (!now.plan.candidates.includes(id)) throw new Error('Generated alias candidate became protected.');
              return now;
            },
            verifyLivePublic: async () => {
              const liveSha = fresh.live.meta?.githubCommitSha;
              const verified = await verifyPublic(client, liveSha);
              verifyLive(verified);
            },
          })
        : true;
      if (!rehomed) {
        protectedIds.add(id);
        console.log(
          `::warning::Preserving assigned alias on ${id}: ${aliasDiagnostics(aliases)}; retention incomplete, release may continue.`
        );
        break;
      }
      // Last check close to DELETE prevents a rollout observed during candidate verification.
      const beforeDelete = await client.alias();
      if (beforeDelete !== pinned || beforeDelete === id) throw new Error('Production alias changed before delete.');
      try {
        await client.delete(id);
        deleted.push(id);
        console.log(`Deleted ${id}`);
        break;
      } catch (error) {
        if (error instanceof ApiError && error.status === 404) break;
        if (!retryable(error) || attempt === 4) throw error;
        await client.sleep(retryDelay(error, attempt));
      }
    }
  }
  const final = await verifiedSnapshot(client);
  verifyLive(final);
  // A remaining candidate may only be intentionally protected by a currently verified real assigned alias.
  // An unclassified remainder, alias change, API error or incomplete inventory remains a hard failure.
  for (const id of final.plan.candidates) {
    if (!protectedIds.has(id) || !(await client.aliases(id)).length)
      throw new Error('Retention incomplete; unverified superseded deployments remain.');
  }
  if ((await client.alias()) !== pinned) throw new Error('Production alias changed after protected-candidate checks.');
  return { ...final, deleted, protected: final.plan.candidates };
}

async function publicRequest(client, path, sha) {
  return client.fetcher('https://' + ALIAS + path + '?sha=' + sha, {
    redirect: 'error',
    cache: 'no-store',
    signal: AbortSignal.timeout(20_000),
  });
}

async function verifyPublicSurface(client, live, sha) {
  for (const [path, title] of [
    ['/', 'SUPLEX SAGA'],
    ['/editor/', 'Move file editor'],
  ]) {
    const response = await publicRequest(client, path, sha);
    if (!response.ok || !(await response.text()).includes(title)) throw new Error('Public route failed: ' + path);
  }
  if ((await client.alias()) !== live) throw new Error('Production alias changed after public check.');
}

export async function verifyPublic(client, sha, expectedUrl) {
  if (!shaPattern.test(sha ?? '')) throw new Error('Missing exact deployment SHA.');
  // A new upload can finish before the production alias propagates. Wait for the exact
  // READY target and uncached public revision file. Never prune if the verification fails.
  for (let attempt = 1; attempt <= 24; attempt++) {
    try {
      const present = await verifiedSnapshot(client);
      const url = present.live.url;
      if (present.live.meta?.githubCommitSha !== sha || (expectedUrl && url !== expectedUrl))
        throw new Error('Expected exact production deployment is not serving yet.');
      const revision = await publicRequest(client, '/deployment-revision.json', sha);
      if (!revision.ok || (await revision.json()).sha !== sha) throw new Error('Public revision mismatch.');
      await verifyPublicSurface(client, present.plan.live, sha);
      return present;
    } catch (error) {
      if (attempt === 24) throw error;
      await client.sleep(5000);
    }
  }
}

function output(name, value) {
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `${name}=${value}\n`);
}

export async function main(args = process.argv.slice(2)) {
  const [mode, sha, url, ...extra] = args;
  if (
    !['preflight', 'guard', 'verify', 'post', 'dry-run'].includes(mode) ||
    extra.length ||
    !shaPattern.test(sha ?? '')
  )
    throw new Error(
      'Usage: node scripts/prune-vercel.mjs preflight|guard|verify|post|dry-run <main-sha> [deployment-url]'
    );
  const client = new VercelClient({
    token: process.env.VERCEL_TOKEN,
    projectId: process.env.VERCEL_PROJECT_ID,
    teamId: process.env.VERCEL_ORG_ID,
  });
  if (mode === 'preflight' || mode === 'dry-run') {
    let initial = await waitSettled(client);
    const alreadyLive = initial.live.meta?.githubCommitSha === sha;
    if (mode === 'preflight') {
      // Verify the existing live public game before sacrificing any backup. If a
      // cutover Git deployment already landed this SHA, verify its exact revision.
      if (alreadyLive) initial = await verifyPublic(client, sha);
      else await verifyPublicSurface(client, initial.plan.live, sha);
    }
    const r = await prune(client, { dryRun: mode === 'dry-run', initial });
    console.log(
      JSON.stringify({
        live: r.plan.live,
        keep: r.plan.keep,
        candidates: r.plan.candidates,
        deleted: r.deleted,
        protected: r.protected ?? [],
      })
    );
    output('project_id', client.projectId);
    output('team_id', client.teamId);
    output('live', r.plan.live);
    output('deploy', String(r.live.meta?.githubCommitSha !== sha));
  } else if (mode === 'guard') {
    const current = await waitSettled(client);
    const alreadyLive = current.live.meta?.githubCommitSha === sha;
    if (current.plan.live !== process.env.EXPECTED_LIVE && !alreadyLive)
      throw new Error('Production changed to a different revision after preflight; rerun preflight.');
    const confirmed = alreadyLive ? await verifyPublic(client, sha) : current;
    await prune(client, { initial: confirmed, expectedLive: current.plan.live, dryRun: false });
    output('deploy', String(!alreadyLive));
  } else {
    const expectedUrl = url ? new URL(url).hostname : undefined;
    const verified = await verifyPublic(client, sha, expectedUrl);
    console.log(`Verified public game/editor SHA ${sha}, deployment ${verified.plan.live}.`);
    output('live', verified.plan.live);
    if (mode === 'post') {
      const retained = await prune(client, { expectedLive: verified.plan.live, expectedSha: sha, dryRun: false });
      if (retained.protected.length) throw new Error('Retention incomplete: verified assigned aliases were preserved.');
    }
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try {
    await main();
  } catch (error) {
    // Do not print response bodies or bearer credentials.
    console.error('Vercel retention/deployment refused: ' + error.message);
    process.exitCode = 1;
  }
}
