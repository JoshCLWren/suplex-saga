// Stage the built browser game and current move-file editor; rebuild dist via pnpm build first.
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { stageFileEditor } from './stage-file-editor.mjs';
import { verifyImmutableAssets } from './verify-vercel-cache.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const output = join(root, 'vercel-output');
const assets = join(root, 'assets');
const pool = JSON.parse(readFileSync(join(root, 'src/data/openPool.json'), 'utf8'));

// A missing pack means an incomplete deployment, not a usable 3D game.
for (let i = 0; i < Math.ceil(pool.length / 4); i++) {
  const pack = join(assets, '3d', 'packs', `men${i}.bin`);
  if (!statSync(pack).size) throw new Error(`Empty wrestler pack: ${pack}`);
}

// Dedicated, full-source models stay outside the shrunk legacy packs.
const sourceQuality = JSON.parse(readFileSync(join(root, 'src/data/sourceQualityModels.json'), 'utf8'));
for (const { model, portrait, gymSheet } of sourceQuality) {
  for (const file of [model, portrait, gymSheet]) {
    if (!statSync(join(root, file)).size) throw new Error(`Empty source-quality wrestler asset: ${file}`);
  }
}

rmSync(output, { recursive: true, force: true });
mkdirSync(join(output, 'dist'), { recursive: true });
for (const file of ['index.html', 'LICENSE', 'LICENSES.txt', 'dist/bundle.js']) {
  cpSync(join(root, file), join(output, file));
}

const authoring = [join(assets, 'sprites', 'parts'), join(assets, '3d', 'quaternius')];
cpSync(assets, join(output, 'assets'), {
  recursive: true,
  filter(source) {
    return !authoring.some((directory) => source === directory || source.startsWith(directory + sep));
  },
});
await stageFileEditor(root, output);
const deploySha = process.env.SUPLEX_BUILD_SHA || process.env.VERCEL_GIT_COMMIT_SHA;
if (deploySha) {
  if (!/^[a-f0-9]{40}$/.test(deploySha)) throw new Error('Invalid deployment commit SHA.');
  writeFileSync(join(output, 'deployment-revision.json'), JSON.stringify({ sha: deploySha }) + '\n');
}
verifyImmutableAssets(output, JSON.parse(readFileSync(join(root, 'vercel.json'), 'utf8')));
const packed = readdirSync(join(output, 'assets', '3d', 'packs')).filter((name) => /^men\d+\.bin$/.test(name));
console.log(
  `Staged browser game and editor with ${packed.length} wrestler packs (${Math.ceil(pool.length / 4)} required)`
);
