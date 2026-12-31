// Exactly one production deploy owner. Never let an unknown config authorize a CLI upload.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export function deploymentMode(config) {
  const enabled = config?.git?.deploymentEnabled;
  if (enabled === false) return 'cli';
  if (
    enabled &&
    typeof enabled === 'object' &&
    !Array.isArray(enabled) &&
    Object.keys(enabled).length === 2 &&
    enabled['**'] === false &&
    enabled.main === true
  )
    return 'git';
  throw new Error('Unknown deploy mode: use Git main-only or scalar false for guarded CI.');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(deploymentMode(JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'))));
}
