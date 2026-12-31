// pnpm move:strip <move id> [hit|miss|blocked] [attacker] [defender] [attackerSize] [defenderSize]   Writes a row of pictures of the move.
// Real roster PNG needs Chrome and source-quality or packed model files. --reference writes offline capsule SVGs.
import { build } from 'esbuild';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { writeRealStrip } from './stripReal.mjs';

const root = path.resolve(import.meta.dirname, '../..');
const args = process.argv.slice(2);
const scaled = args.includes('--scaled-reference');
if (args.includes('--reference') || scaled) {
  try {
    const bundle = path.join(root, 'node_modules/.cache/move-strip-reference.mjs');
    await build({
      entryPoints: [path.join(import.meta.dirname, 'stripReference.entry.ts')],
      bundle: true,
      platform: 'node',
      format: 'esm',
      external: ['three'],
      outfile: bundle,
    });
    const { writeReferenceStrips } = await import(pathToFileURL(bundle).href);
    writeReferenceStrips(
      root,
      args.filter((arg) => arg !== '--reference' && arg !== '--scaled-reference'),
      scaled
    );
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
} else {
  try {
    console.log(await writeRealStrip(root, args));
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}
