import { GENERATED_MAIN_ALIAS } from '../scripts/rehome-vercel-alias.mjs';
import { deploymentMode } from '../scripts/vercel-deployment-mode.mjs';
import { createHash } from 'node:crypto';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { verifyImmutableAssets } from '../scripts/verify-vercel-cache.mjs';
import { planRetention } from '../scripts/plan-vercel-retention.mjs';
import { VercelClient, prune, verifyPublic, waitSettled } from '../scripts/prune-vercel.mjs';

const config = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url)));
const id = 'prj_game';
const project = {
  id,
  name: 'suplex-saga',
  targets: { production: { id: 'dpl_live' } },
};
const row = (uid, created, readyState = 'READY', target = 'production', projectId = id) => ({
  uid,
  created,
  readyState,
  target,
  projectId,
});
const inventory = [
  row('dpl_live', 5),
  row('dpl_previous', 4),
  row('dpl_old', 3),
  row('dpl_error', 6, 'ERROR'),
  row('dpl_preview', 7, 'READY', 'preview'),
  row('dpl_building', 8, 'BUILDING', 'preview'),
];

describe('Vercel retention safety', () => {
  it('keeps only live production and all in-progress while selecting other terminal rows', () => {
    const plan = planRetention(id, project, inventory);
    expect(plan.mode).toBe('dry-run');
    expect(plan.keep).toEqual(['dpl_building', 'dpl_live']);
    expect(plan.candidates).toEqual(['dpl_old', 'dpl_previous', 'dpl_error', 'dpl_preview']);
  });
  it('keeps every READY production during an unsettled rollout, even if alias points to incoming build', () => {
    const rollout = {
      ...project,
      targets: { production: { id: 'dpl_incoming' } },
    };
    const plan = planRetention(id, rollout, [...inventory, row('dpl_incoming', 9, 'QUEUED')]);
    expect(plan.settled).toBe(false);
    expect(plan.keep).toContain('dpl_old');
    expect(plan.keep).toContain('dpl_live');
    expect(plan.keep).toContain('dpl_previous');
  });
  it('protects unknown states or targets and rejects other project, missing alias/row, duplicate or mixed inventory', () => {
    expect(planRetention(id, project, [...inventory, row('dpl_unknown', 9, 'UNKNOWN')]).keep).toContain('dpl_unknown');
    expect(planRetention(id, project, [...inventory, row('dpl_unknown', 9, 'READY', 'custom')]).keep).toContain(
      'dpl_unknown'
    );
    expect(() => planRetention(id, { ...project, name: 'comic-pile' }, inventory)).toThrow();
    expect(() => planRetention(id, { ...project, id: 'prj_other' }, inventory)).toThrow();
    expect(() => planRetention(id, project, inventory.slice(1))).toThrow();
    expect(() => planRetention(id, project, [...inventory, inventory[0]])).toThrow();
    expect(() => planRetention(id, project, [...inventory, row('dpl_mixed', 0, 'ERROR', null, 'prj_other')])).toThrow();
  });
});

describe('Vercel immutable asset safety', () => {
  it('keeps production-only deploy configuration and proves all current versioned bytes', () => {
    expect(config.git.deploymentEnabled).toBe(false);
    expect(deploymentMode(config)).toBe('cli');
    const root = new URL('..', import.meta.url).pathname;
    const verified = verifyImmutableAssets(root, config);
    expect(verified.length).toBeGreaterThanOrEqual(12);
    expect(verified.every((path) => !path.endsWith('.webp'))).toBe(true);
  });
  it('never silently treats a model-keyed portrait, old pack/font or mutable move as immutable', () => {
    const rules = config.headers.filter(({ headers }) => headers.some(({ value }) => value.includes('immutable')));
    const matches = (path) =>
      rules.some(({ source }) => new RegExp('^' + source.replace(':asset(', '(') + '$').test(path));
    for (const path of [
      '/',
      '/index.html',
      '/editor/',
      '/editor/file-editor.js',
      '/dist/bundle.js',
      '/file-moves.json',
      '/deployment-revision.json',
      '/moves/snap_suplex.json',
      '/assets/3d/packs/men0.bin',
      '/assets/fonts/Silkscreen-Regular.ttf',
      '/assets/3d/source-quality/kojiro-sakamoto.9991fdf3.webp',
    ])
      expect(matches(path)).toBe(false);
    for (const path of [
      '/assets/3d/source-quality/kojiro-sakamoto.9991fdf3.glb',
      '/assets/3d/source-quality/kojiro-sakamoto.9991fdf3.gym-564596c7.png',
      '/assets/3d/source-quality/darius-mistry.8996d1cb.referee-715d58e2.png',
      '/assets/3d/ring/gym-ring-base-7bb35f59.png',
    ])
      expect(matches(path)).toBe(true);
  });
  it('rejects changing bytes under an old immutable path', () => {
    const root = mkdtempSync(join(tmpdir(), 'vercel-cache-'));
    try {
      const dir = join(root, 'assets/3d/source-quality');
      mkdirSync(dir, { recursive: true });
      mkdirSync(join(root, 'assets/3d/ring'), { recursive: true });
      const hash = createHash('sha256').update('first').digest('hex').slice(0, 8);
      const path = join(dir, 'wrestler.' + hash + '.glb');
      writeFileSync(path, 'first');
      expect(verifyImmutableAssets(root, config)).toHaveLength(1);
      writeFileSync(path, 'changed');
      expect(() => verifyImmutableAssets(root, config)).toThrow('Immutable asset bytes');
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});

const team = 'team_game';
const sha = 'a'.repeat(40);
const publicAlias = 'suplex-saga.vercel.app';
const goodProject = {
  ...project,
  accountId: team,
  link: { type: 'github', org: 'JoshCLWren', repo: 'suplex-saga', repoId: 1507788883, productionBranch: 'main' },
};

function apiStub({ rows = structuredClone(inventory), override = {}, onRequest, sleep } = {}) {
  const state = {
    rows,
    project: structuredClone(goodProject),
    alias: 'dpl_live',
    aliases: new Map(),
    calls: [],
    deletes: [],
    slept: [],
    generatedAlias: null,
    configuredGeneratedDomain: false,
    rehomes: [],
    ...override,
  };
  const json = (payload, status = 200, headers = {}) => new Response(JSON.stringify(payload), { status, headers });
  const fetcher = async (input, options) => {
    const u = new URL(input);
    const method = options.method ?? 'GET';
    state.calls.push({ method, path: u.pathname, params: Object.fromEntries(u.searchParams) });
    const custom = await onRequest?.(state, u, method);
    if (custom !== undefined) return custom;
    if (u.hostname === publicAlias) {
      expect(options.headers).toBeUndefined();
      if (u.pathname === '/deployment-revision.json') return json({ sha });
      return new Response(u.pathname === '/editor/' ? 'Move file editor' : 'SUPLEX SAGA');
    }
    expect(u.origin).toBe('https://api.vercel.com');
    expect(options.headers.Authorization).toBe('Bearer test-secret');
    if (u.pathname === '/v9/projects/suplex-saga') {
      expect(u.searchParams.get('slug')).toBe('joshclwrens-projects');
      return json(state.project);
    }
    expect(u.searchParams.get('teamId')).toBe(team);
    if (u.pathname === '/v9/projects/' + id) return json(state.project);
    if (u.pathname === '/v4/aliases/' + publicAlias) {
      expect(u.searchParams.get('projectId')).toBe(id);
      return json({ alias: publicAlias, projectId: id, deploymentId: state.alias });
    }
    if (u.pathname === '/v4/aliases/' + GENERATED_MAIN_ALIAS) {
      expect(u.searchParams.get('projectId')).toBe(id);
      return json({ alias: GENERATED_MAIN_ALIAS, projectId: id, deploymentId: state.generatedAlias });
    }
    if (u.pathname === '/v9/projects/' + id + '/domains/' + GENERATED_MAIN_ALIAS)
      return state.configuredGeneratedDomain ? json({ name: GENERATED_MAIN_ALIAS, projectId: id }) : json({}, 404);
    if (u.pathname === '/v7/deployments') {
      expect(u.searchParams.get('projectId')).toBe(id);
      const cursor = u.searchParams.get('until');
      const at = cursor === null ? 0 : 10000 - Number(cursor);
      return json({
        deployments: state.rows.slice(at, at + 2),
        pagination: { next: at + 2 < state.rows.length ? 10000 - at - 2 : null },
      });
    }
    const match = /^\/v13\/deployments\/(dpl_\w+)$/.exec(u.pathname);
    if (match) {
      const found = state.rows.find((r) => r.uid === match[1]);
      if (!found) return json({}, 404);
      if (method === 'DELETE') {
        expect(found.uid).not.toBe(state.alias);
        expect(found.projectId).toBe(id);
        state.deletes.push(found.uid);
        state.rows = state.rows.filter((r) => r.uid !== found.uid);
        return json({ state: 'DELETED' });
      }
      return json({
        ...found,
        id: found.uid,
        meta: { githubCommitSha: sha, githubCommitRef: found.ref ?? 'main' },
        url: found.uid + '.vercel.app',
      });
    }
    const aliases = /^\/v2\/deployments\/(dpl_\w+)\/aliases$/.exec(u.pathname);
    if (aliases && method === 'POST') {
      expect(options.headers['Content-Type']).toBe('application/json');
      expect(JSON.parse(options.body)).toEqual({ alias: GENERATED_MAIN_ALIAS });
      expect(aliases[1]).toBe(state.alias);
      const old = state.generatedAlias;
      state.rehomes.push({ old, live: aliases[1] });
      state.generatedAlias = aliases[1];
      state.aliases.set(
        old,
        (state.aliases.get(old) ?? []).filter((a) => a.alias !== GENERATED_MAIN_ALIAS)
      );
      state.aliases.set(aliases[1], [...(state.aliases.get(aliases[1]) ?? []), { alias: GENERATED_MAIN_ALIAS }]);
      return json({ alias: GENERATED_MAIN_ALIAS, oldDeploymentId: old, uid: 'alias_test' });
    }
    if (aliases) return json({ aliases: state.aliases.get(aliases[1]) ?? [] });
    throw new Error('Unexpected API endpoint: ' + method + ' ' + u.pathname);
  };
  const client = new VercelClient({
    token: 'test-secret',
    fetcher,
    sleep: async (ms) => {
      state.slept.push(ms);
      await sleep?.(state, ms);
    },
  });
  return { state, client, json };
}

describe('Scoped CI Vercel retention API', () => {
  it('discovers only exact project/team, reads all pages, dry runs without writes, then prunes to only the verified live and active preview', async () => {
    const { state, client } = apiStub();
    const initial = await prune(client);
    expect(initial.plan.candidates).toEqual(['dpl_old', 'dpl_previous', 'dpl_error', 'dpl_preview']);
    expect(state.deletes).toEqual([]);
    expect(state.calls.filter((c) => c.path === '/v7/deployments')).toHaveLength(3);
    expect(client.projectId).toBe(id);
    expect(client.teamId).toBe(team);
    const final = await prune(client, { dryRun: false, expectedLive: 'dpl_live' });
    expect(final.deleted).toEqual(['dpl_old', 'dpl_previous', 'dpl_error', 'dpl_preview']);
    expect(state.rows.map((r) => r.uid)).toEqual(['dpl_live', 'dpl_building']);
    expect(final.plan.candidates).toEqual([]);
  });
  it.each([
    ['other repo', { ...goodProject, link: { ...goodProject.link, repo: 'comic-pile' } }],
    ['other repo ID', { ...goodProject, link: { ...goodProject.link, repoId: 1 } }],
    ['other branch', { ...goodProject, link: { ...goodProject.link, productionBranch: 'preview' } }],
    ['other name', { ...goodProject, name: 'comic-pile' }],
    ['missing team', { ...goodProject, accountId: undefined }],
  ])('rejects %s identity without DELETE', async (_, wrongProject) => {
    const { state, client } = apiStub({ override: { project: wrongProject } });
    await expect(prune(client, { dryRun: false })).rejects.toThrow(/exact Suplex/);
    expect(state.calls.every((c) => c.method === 'GET')).toBe(true);
  });
  it('rejects missing token and invalid pinned project/team', () => {
    expect(() => new VercelClient({ token: '' })).toThrow(/VERCEL_TOKEN/);
    expect(() => new VercelClient({ token: 'x', projectId: 'comic-pile' })).toThrow(/VERCEL_PROJECT_ID/);
    expect(() => new VercelClient({ token: 'x', teamId: 'wrong' })).toThrow(/VERCEL_ORG_ID/);
  });
  it('rejects alias from another project or conflicting nested alias', async () => {
    for (const alias of [
      { alias: publicAlias, projectId: 'prj_other', deploymentId: 'dpl_live' },
      { alias: publicAlias, projectId: id, deploymentId: 'dpl_live', deployment: { id: 'dpl_previous' } },
    ]) {
      const { state, client } = apiStub({
        onRequest: (_, u) => (u.pathname.startsWith('/v4/aliases/') ? new Response(JSON.stringify(alias)) : undefined),
      });
      await expect(prune(client, { dryRun: false })).rejects.toThrow(/exact production alias/);
      expect(state.deletes).toEqual([]);
    }
  });
  it('fails closed on active production or READY production newer than the actual alias', async () => {
    for (const stateName of ['BUILDING', 'READY']) {
      const { state, client } = apiStub({ rows: [...inventory, row('dpl_incoming', 10, stateName)] });
      await expect(prune(client, { dryRun: false })).rejects.toThrow(/unsettled/);
      expect(state.deletes).toEqual([]);
    }
  });
  it('waits only while rollout is unsettled, without deleting', async () => {
    const { state, client } = apiStub({
      rows: [...inventory, row('dpl_incoming', 10, 'BUILDING')],
      sleep: (s) => {
        s.rows = s.rows.filter((r) => r.uid !== 'dpl_incoming');
      },
    });
    expect((await waitSettled(client)).plan.live).toBe('dpl_live');
    expect(state.slept).toEqual([5000]);
    expect(state.deletes).toEqual([]);
  });
  it('fails closed on repeated, missing, malformed pages and mixed project rows', async () => {
    const bad = [
      { deployments: [inventory[0]], pagination: { next: 88 } },
      { deployments: [inventory[0]] },
      { deployments: [], pagination: { next: 88 } },
    ];
    for (const payload of bad) {
      const { state, client } = apiStub({
        onRequest: (_, u) => (u.pathname === '/v7/deployments' ? new Response(JSON.stringify(payload)) : undefined),
      });
      await expect(prune(client, { dryRun: false })).rejects.toThrow(/inventory|pagination/i);
      expect(state.deletes).toEqual([]);
    }
    const { state, client } = apiStub({ rows: [...inventory, row('dpl_other', 1, 'ERROR', null, 'prj_other')] });
    await expect(prune(client, { dryRun: false })).rejects.toThrow(/mixed/);
    expect(state.deletes).toEqual([]);
  });
  it('preserves a custom alias candidate while safely pruning all others and permits release', async () => {
    const { state, client } = apiStub();
    state.aliases.set('dpl_old', [{ alias: 'another.example' }]);
    const result = await prune(client, { dryRun: false });
    expect(result.protected).toEqual(['dpl_old']);
    expect(state.deletes).toEqual(['dpl_previous', 'dpl_error', 'dpl_preview']);
    expect(state.rehomes).toEqual([]);
    expect(state.rows.map((r) => r.uid)).toContain('dpl_old');
  });
  it('rehomes exactly the generated Git-main alias to verified live, validates both identities then deletes former deployment', async () => {
    const { state, client } = apiStub();
    state.generatedAlias = 'dpl_old';
    state.aliases.set('dpl_old', [{ alias: GENERATED_MAIN_ALIAS }]);
    const result = await prune(client, { dryRun: false });
    expect(result.protected).toEqual([]);
    expect(state.rehomes).toEqual([{ old: 'dpl_old', live: 'dpl_live' }]);
    expect(state.generatedAlias).toBe('dpl_live');
    expect(state.aliases.get('dpl_live')).toEqual([{ alias: GENERATED_MAIN_ALIAS }]);
    const post = state.calls.findIndex((c) => c.method === 'POST');
    const remove = state.calls.findIndex((c) => c.method === 'DELETE' && c.path.endsWith('dpl_old'));
    expect(post).toBeGreaterThan(0);
    expect(remove).toBeGreaterThan(post);
    expect(state.calls.slice(post + 1, remove).some((c) => c.path === '/v4/aliases/' + GENERATED_MAIN_ALIAS)).toBe(
      true
    );
    expect(state.calls.slice(post + 1, remove).some((c) => c.path === '/v2/deployments/dpl_old/aliases')).toBe(true);
    expect(state.deletes).toContain('dpl_old');
  });
  it.each(['configured domain', 'mixed aliases', 'redirect', 'protection bypass', 'different branch'])(
    'preserves generated-looking aliases if %s',
    async (reason) => {
      const { state, client } = apiStub();
      state.generatedAlias = 'dpl_old';
      state.aliases.set('dpl_old', [{ alias: GENERATED_MAIN_ALIAS }]);
      if (reason === 'configured domain') state.configuredGeneratedDomain = true;
      if (reason === 'mixed aliases') state.aliases.get('dpl_old').push({ alias: 'custom.example' });
      if (reason === 'redirect') state.aliases.get('dpl_old')[0].redirect = 'example.com';
      if (reason === 'protection bypass') state.aliases.get('dpl_old')[0].protectionBypass = 'test-not-logged';
      if (reason === 'different branch') state.rows.find((r) => r.uid === 'dpl_old').ref = 'dev';
      const result = await prune(client, { dryRun: false });
      expect(result.protected).toEqual(['dpl_old']);
      expect(state.rehomes).toEqual([]);
      expect(state.deletes).not.toContain('dpl_old');
    }
  );
  it('fails closed if generated alias identity is wrong or changes in the relocation check', async () => {
    for (const deploymentId of ['dpl_previous', 'dpl_old']) {
      const { state, client } = apiStub({
        onRequest: (_, u) =>
          u.pathname === '/v4/aliases/' + GENERATED_MAIN_ALIAS
            ? new Response(
                JSON.stringify({
                  alias: GENERATED_MAIN_ALIAS,
                  projectId: deploymentId === 'dpl_old' ? 'prj_other' : id,
                  deploymentId,
                })
              )
            : undefined,
      });
      state.generatedAlias = 'dpl_old';
      state.aliases.set('dpl_old', [{ alias: GENERATED_MAIN_ALIAS }]);
      await expect(prune(client, { dryRun: false })).rejects.toThrow(
        /Generated main alias changed|exact generated main alias/
      );
      expect(state.rehomes).toEqual([]);
      expect(state.deletes).toEqual([]);
    }
  });
  it('detects an alias race after candidate detail before DELETE', async () => {
    const { state, client } = apiStub({
      onRequest: (s, u) => {
        if (u.pathname === '/v13/deployments/dpl_old') {
          s.alias = 'dpl_previous';
          s.project.targets.production.id = 'dpl_previous';
        }
      },
    });
    await expect(prune(client, { dryRun: false })).rejects.toThrow(/alias changed/);
    expect(state.deletes).toEqual([]);
  });
  it('revalidates the complete snapshot before retrying 429/5xx deletion', async () => {
    let attempts = 0;
    const { state, client } = apiStub({
      onRequest: (s, u, m) => {
        if (m === 'DELETE' && u.pathname.endsWith('dpl_old') && attempts++ < 2)
          return new Response('{}', { status: attempts === 1 ? 429 : 503, headers: { 'retry-after': '1' } });
      },
    });
    expect((await prune(client, { dryRun: false })).deleted).toContain('dpl_old');
    expect(state.slept).toHaveLength(2);
    const first = state.calls.findIndex((c) => c.method === 'DELETE');
    const second = state.calls.findIndex((c, i) => i > first && c.method === 'DELETE');
    expect(state.calls.slice(first + 1, second).some((c) => c.path === '/v7/deployments')).toBe(true);
  });
  it('stops retrying deletion when a new rollout appears during backoff', async () => {
    const { state, client } = apiStub({
      onRequest: (_, u, m) => (m === 'DELETE' ? new Response('{}', { status: 429 }) : undefined),
      sleep: (s) => {
        s.rows.push(row('dpl_incoming', 10, 'BUILDING'));
      },
    });
    await expect(prune(client, { dryRun: false })).rejects.toThrow(/unsettled/);
    expect(state.calls.filter((c) => c.method === 'DELETE')).toHaveLength(1);
    expect(state.deletes).toEqual([]);
  });
  it('treats 404 as already absent only when final inventory verifies removal', async () => {
    const gone = apiStub({
      onRequest: (s, u, m) => {
        if (m === 'DELETE' && u.pathname.endsWith('dpl_old')) {
          s.rows = s.rows.filter((r) => r.uid !== 'dpl_old');
          return new Response('{}', { status: 404 });
        }
      },
    });
    expect((await prune(gone.client, { dryRun: false })).plan.candidates).toEqual([]);
    const lied = apiStub({
      onRequest: (_, u, m) =>
        m === 'DELETE' && u.pathname.endsWith('dpl_old') ? new Response('{}', { status: 404 }) : undefined,
    });
    await expect(prune(lied.client, { dryRun: false })).rejects.toThrow(/Retention incomplete/);
  });
  it('requires public exact revision and both routes before cleanup on the new exact SHA', async () => {
    const { state, client } = apiStub();
    expect((await verifyPublic(client, sha, 'dpl_live.vercel.app')).plan.live).toBe('dpl_live');
    expect(state.calls.some((c) => c.path === '/deployment-revision.json')).toBe(true);
    expect(state.calls.some((c) => c.path === '/editor/')).toBe(true);
    expect(state.deletes).toEqual([]);
    const wrong = apiStub({
      onRequest: (_, u) =>
        u.pathname === '/deployment-revision.json' ? new Response(JSON.stringify({ sha: 'b'.repeat(40) })) : undefined,
    });
    await expect(verifyPublic(wrong.client, sha, 'dpl_live.vercel.app')).rejects.toThrow(/Public revision mismatch/);
    expect(wrong.state.deletes).toEqual([]);
  });
  it('serializes production-only CI and places cleanup before and after its one upload', () => {
    const workflow = readFileSync(new URL('../.github/workflows/deploy-production.yml', import.meta.url), 'utf8');
    expect(workflow).toContain('branches: [main]');
    expect(workflow.indexOf('node scripts/vercel-deployment-mode.mjs')).toBeLessThan(workflow.indexOf('VERCEL_TOKEN:'));
    expect(workflow).toMatch(
      /name: Prune superseded deployments before building\s+if: steps\.mode\.outputs\.mode == 'cli'/
    );
    expect(workflow).not.toContain('pull_request:');
    expect(workflow).toContain('cancel-in-progress: false');
    expect(workflow).toContain("github.ref == 'refs/heads/main'");
    expect(workflow.indexOf('prune-vercel.mjs preflight')).toBeLessThan(workflow.indexOf('vercel build --prod'));
    expect(workflow.indexOf('prune-vercel.mjs guard')).toBeLessThan(
      workflow.indexOf('vercel deploy --prebuilt --prod')
    );
    expect(workflow.indexOf('prune-vercel.mjs verify')).toBeLessThan(workflow.indexOf('prune-vercel.mjs post'));
    expect(workflow.match(/vercel deploy --prebuilt --prod/g)).toHaveLength(1);
  });
});

it('accepts exactly one deployment owner, never an unknown or preview-enabled configuration', () => {
  expect(deploymentMode({ git: { deploymentEnabled: false } })).toBe('cli');
  expect(deploymentMode({ git: { deploymentEnabled: { '**': false, main: true } } })).toBe('git');
  for (const enabled of [true, undefined, { main: true }, { '**': true }, { '**': false, main: true, dev: true }])
    expect(() => deploymentMode({ git: { deploymentEnabled: enabled } })).toThrow(/Unknown deploy mode/);
});
