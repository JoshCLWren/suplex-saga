// Read-only planner. No credentials, network or deletion API. See docs/vercel-retention.md.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const projectIdPattern = /^prj_[A-Za-z0-9]+$/;
const deploymentIdPattern = /^dpl_[A-Za-z0-9_]+$/;
const terminal = new Set(['READY', 'ERROR', 'CANCELED', 'FAILED', 'BLOCKED']);

export function planRetention(projectId, project, deployments) {
  if (!projectIdPattern.test(projectId) || project?.id !== projectId || project.name !== 'suplex-saga')
    throw new Error('Expected the exact pinned suplex-saga project ID and name.');
  const alias = project.targets?.production;
  const live = typeof alias === 'string' ? alias : (alias?.id ?? alias?.uid);
  if (!deploymentIdPattern.test(live ?? '')) throw new Error('Missing production target.');
  if (!Array.isArray(deployments)) throw new Error('Missing deployment inventory.');
  const rows = new Map();
  for (const row of deployments) {
    if (!row || row.projectId !== projectId) throw new Error('Missing or mixed deployment project ID.');
    const id = row.uid ?? row.id;
    const created = row.created ?? row.createdAt;
    const state = row.readyState ?? row.state;
    if (!deploymentIdPattern.test(id) || !Number.isSafeInteger(created) || created < 0 || typeof state !== 'string')
      throw new Error('Malformed deployment inventory.');
    if (rows.has(id)) throw new Error('Duplicate deployment ID; inventory may be incomplete.');
    rows.set(id, { id, created, state, target: row.target });
  }
  const current = rows.get(live);
  if (!current || current.target !== 'production') throw new Error('Production target absent from inventory.');
  const ordered = [...rows.values()].sort((a, b) => b.created - a.created || a.id.localeCompare(b.id));
  const readyProduction = ordered.filter((item) => item.target === 'production' && item.state === 'READY');
  // Unknown state/target is protected, not permission to delete. During an unsettled production
  // rollout, even older READY deployments could still carry the serving alias.
  const settled =
    current.state === 'READY' && !ordered.some((item) => item.target === 'production' && !terminal.has(item.state));
  const rollback = readyProduction.find((item) => item.id !== live);
  const keepers = new Set([live]);
  if (rollback) keepers.add(rollback.id);
  for (const item of ordered) {
    if (
      !terminal.has(item.state) ||
      !['production', 'preview', null].includes(item.target) ||
      (!settled && item.target === 'production' && item.state === 'READY')
    )
      keepers.add(item.id);
  }
  return {
    mode: 'dry-run',
    projectId,
    live,
    rollback: rollback?.id ?? null,
    settled,
    keep: ordered.filter((item) => keepers.has(item.id)).map((item) => item.id),
    candidates: ordered
      .filter((item) => !keepers.has(item.id))
      .reverse()
      .map((item) => item.id),
  };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try {
    const [, , projectId, input, ...extra] = process.argv;
    if (!input || extra.length) throw new Error('Usage: node scripts/plan-vercel-retention.mjs prj_ID inventory.json');
    const { project, deployments, complete } = JSON.parse(readFileSync(input, 'utf8'));
    if (complete !== true) throw new Error('Inventory must attest all deployment pages were collected.');
    console.log(JSON.stringify(planRetention(projectId, project, deployments), null, 2));
  } catch (error) {
    console.error('Retention planning refused:', error.message);
    process.exitCode = 1;
  }
}
