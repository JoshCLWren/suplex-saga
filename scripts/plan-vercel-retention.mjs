// Pure plan, also available as an offline dry-run CLI. Network mutation lives in prune-vercel.mjs.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export const projectIdPattern = /^prj_[A-Za-z0-9]+$/;
export const deploymentIdPattern = /^dpl_[A-Za-z0-9_]+$/;
export const terminal = new Set(['READY', 'ERROR', 'CANCELED', 'FAILED', 'BLOCKED']);
const recognizedTarget = (target) => ['production', 'preview', null].includes(target);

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
  // A concurrent production rollout or newer successful production that is not yet aliased
  // can still need its predecessor. Never delete anything until that ambiguity is resolved.
  const settled =
    current.state === 'READY' &&
    !ordered.some(
      (item) =>
        !recognizedTarget(item.target) ||
        (item.target === 'production' &&
          (!terminal.has(item.state) ||
            (item.state === 'READY' && item.id !== live && item.created >= current.created)))
    );
  const keepers = new Set(
    ordered.filter((item) => !settled || item.id === live || !terminal.has(item.state)).map((item) => item.id)
  );
  return {
    mode: 'dry-run',
    projectId,
    live,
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
