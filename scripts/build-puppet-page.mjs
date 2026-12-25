// Builds the posing page into tools/puppet/dist: node scripts/build-puppet-page.mjs
import * as esbuild from 'esbuild';
import fs from 'fs';

const out = 'tools/puppet/dist';
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
await esbuild.build({ entryPoints: ['tools/puppet/main.ts'], bundle: true, outfile: `${out}/puppet.js`, charset: 'utf8', logLevel: 'error' });
for (const f of ['tools/puppet/index.html', 'assets/sprites/puppet/average.webp', 'assets/sprites/doll/faces.webp', 'assets/sprites/doll/backs.webp']) {
  fs.copyFileSync(f, `${out}/${f.split('/').pop()}`);
}
