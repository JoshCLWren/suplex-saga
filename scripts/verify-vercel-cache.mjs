// The last eight hex characters in these paths hash the file itself, not its source model.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

function immutableRoutes(config) {
  return config.headers
    .filter(({ headers }) =>
      headers.some(({ key, value }) => key.toLowerCase() === 'cache-control' && value.includes('immutable'))
    )
    .map(({ source }) => new RegExp('^' + source.replace(':asset(', '(') + '$'));
}

// Guard the same path rules used by Vercel, including future files in these directories.
export function verifyImmutableAssets(root, config) {
  const routes = immutableRoutes(config);
  const verified = [];
  for (const dir of ['assets/3d/source-quality', 'assets/3d/ring']) {
    for (const name of readdirSync(join(root, dir))) {
      const path = dir + '/' + name;
      if (!routes.some((route) => route.test('/' + path))) continue;
      const actual = createHash('sha256')
        .update(readFileSync(join(root, path)))
        .digest('hex')
        .slice(0, 8);
      if (!name.endsWith('.' + actual + '.glb') && !name.endsWith('-' + actual + '.png')) {
        throw new Error('Immutable asset bytes do not match the filename: ' + path);
      }
      verified.push(path);
    }
  }
  return verified;
}
