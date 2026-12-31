import { deploymentIdPattern } from './plan-vercel-retention.mjs';

// Literal generated main-branch URL of the verified Suplex project/team, not a custom domain or the primary alias.
export const GENERATED_MAIN_ALIAS = 'suplex-saga-git-main-joshclwrens-projects.vercel.app';
const GENERATED_SCOPE_ALIAS = 'suplex-saga-joshclwrens-projects.vercel.app';

export function aliasDiagnostics(rows) {
  // The repository is public: never print unknown domain names, API payloads, redirect targets or protection bypass values.
  return rows
    .map((row) => {
      if (row?.alias === GENERATED_MAIN_ALIAS) return 'exact generated Suplex main-branch alias';
      if (row?.alias === GENERATED_SCOPE_ALIAS) return 'exact generated Suplex scope-production alias (protected)';
      if (row?.alias === 'suplex-saga.vercel.app') return 'primary production alias (protected)';
      return 'unknown or custom alias (protected)';
    })
    .join(', ');
}

async function generatedMainAlias(client) {
  const a = await client.request('GET', '/v4/aliases/' + GENERATED_MAIN_ALIAS, { projectId: client.projectId });
  if (
    a?.alias !== GENERATED_MAIN_ALIAS ||
    a.projectId !== client.projectId ||
    a.redirect ||
    a.deletedAt ||
    a.protectionBypass ||
    a.microfrontends ||
    !deploymentIdPattern.test(a.deploymentId ?? '') ||
    (a.deployment?.id && a.deployment.id !== a.deploymentId)
  )
    throw new Error('Could not verify exact generated main alias identity.');
  return a.deploymentId;
}

async function generatedMainIsProjectDomain(client) {
  try {
    await client.request('GET', '/v9/projects/' + client.projectId + '/domains/' + GENERATED_MAIN_ALIAS);
    return true;
  } catch (error) {
    if (error?.status === 404) return false;
    throw error;
  }
}

async function reassignGeneratedMainAlias(client, live, old) {
  if (!deploymentIdPattern.test(live) || !deploymentIdPattern.test(old) || live === old)
    throw new Error('Invalid generated main alias rehome deployment IDs.');
  const assigned = await client.request(
    'POST',
    '/v2/deployments/' + live + '/aliases',
    {},
    { alias: GENERATED_MAIN_ALIAS }
  );
  if (assigned?.alias !== GENERATED_MAIN_ALIAS || assigned.oldDeploymentId !== old)
    throw new Error('Generated main alias assignment receipt did not match the verified former deployment.');
}

/** Only relocate the one documented generated URL from a settled old Git-main deployment to verified live.
 * All other assigned aliases keep their deployment protected. Do not attempt to delete individual aliases. */
export async function rehomeGeneratedMainAlias(client, { id, detail, aliases, pinned, snapshot, verifyLivePublic }) {
  // Explicit protected candidate outcome is not a project/target/inventory verification failure.
  // It may remain while the rest of the verified project is safely pruned and released.
  if (
    aliases.length !== 1 ||
    aliases[0]?.alias !== GENERATED_MAIN_ALIAS ||
    aliases[0].redirect ||
    aliases[0].protectionBypass
  )
    return false;
  if (
    detail.projectId !== client.projectId ||
    (detail.readyState ?? detail.state) !== 'READY' ||
    detail.target !== 'production' ||
    detail.meta?.githubCommitRef !== 'main'
  )
    return false;
  // A manually registered domain is not a disposable generated alias, even if its spelling is identical.
  if (await generatedMainIsProjectDomain(client)) return false;
  if ((await generatedMainAlias(client)) !== id) throw new Error('Generated main alias changed before rehome.');
  await snapshot(); // exact all-page, live, target and candidate stability, supplied by retention.
  await verifyLivePublic(); // verify actual exact current live revision and both routes.
  if (await generatedMainIsProjectDomain(client)) return false;
  if ((await generatedMainAlias(client)) !== id || (await client.alias()) !== pinned)
    throw new Error('Generated or production alias changed immediately before rehome.');
  await reassignGeneratedMainAlias(client, pinned, id);
  // An alias assignment is not evidence by itself. Re-read both actual identities and the old alias list.
  await snapshot();
  if ((await generatedMainAlias(client)) !== pinned || (await client.aliases(id)).length)
    throw new Error('Generated main alias reassignment not yet verified; keep the former deployment.');
  console.log(`Rehomed ${GENERATED_MAIN_ALIAS} from ${id} to ${pinned}.`);
  return true;
}
