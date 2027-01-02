import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { sourceQualityModel } from '../../../src/data/sourceQualityModels';
import { parseGeometryGlb } from '../../moves/physicalModel';
import { defaults } from '../../moves/physicalCheck';
import { walkFrames } from './walk';
import { plan } from './plant';
import { capture, metrics, nativeFrames, STEP_MS, compare } from './measure';

const sha = (data: Buffer) => createHash('sha256').update(data).digest('hex');
async function run() {
  const input = readFileSync(process.argv[2]);
  if (sha(input) !== '06c7f9413df6ab13bc627c2156f4c08c5177e0538bfc8e3fb0b0aabc6aa4f1d7')
    throw Error('Expected pinned Ajian firstwalk.bvh');
  const frames = walkFrames(input.toString());
  const tolerance = defaults.floorTolerance;
  const runs = [];
  for (const model of ['kojiro-sakamoto', 'tane-whakatau']) {
    const asset = sourceQualityModel(model);
    if (!asset) throw Error('Missing model ' + model);
    const bytes = readFileSync(asset.model);

    for (const [name, path] of [
      ['native', nativeFrames(frames)],
      ['ajian', frames],
    ] as const) {
      const rows = capture(await parseGeometryGlb(bytes), path);
      runs.push({ model, modelHash: sha(bytes), name, metrics: metrics(rows, tolerance), rows });
      if (name === 'ajian') {
        const last = path.at(-1)!;
        const goalsFor = (side: 'left' | 'right') =>
          plan(rows, side, last.forward / last.seconds, tolerance, STEP_MS / 1000);
        const goals = { left: goalsFor('left'), right: goalsFor('right') };
        const adjusted = capture(await parseGeometryGlb(bytes), path, goals);
        const comparison = compare(rows, adjusted, goals);
        if (comparison.status !== 'measured') process.exitCode = 2;
        runs.push({
          comparison,
          model,
          modelHash: sha(bytes),
          name: 'corrected',
          metrics: metrics(adjusted, tolerance),
          goals,
          rows: adjusted,
        });
      }
    }
  }
  console.log(JSON.stringify({ source: sha(input), tolerance, runs }));
}
run().catch((error) => {
  console.error(JSON.stringify({ status: 'unknown', reason: String(error) }));
  process.exitCode = 2;
});
