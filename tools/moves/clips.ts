// pnpm move:clips <move.json> [attacker-size defender-size]
import { readRadii } from './clipRadii';
import { readFileSync } from 'node:fs';
import { readMove } from '../../src/data/moveFile/check';
import { describeOverlap } from '../../src/data/moveFile/clipping';
import { SIZES } from '../../src/data/moveFile/move';
import type { Size } from '../../src/data/moveFile/sample';
import { intervals, scanMove } from './clipDiagnostics';
import { worstFloorViolations } from './referenceFloor';
import { REFERENCE_HEIGHTS } from './referenceRig';
const size = (s: string | undefined): Size => {
  if (s === undefined) return 'medium';
  const found = SIZES.find((v) => v === s);
  if (!found) throw new Error('Expected size: small, medium, or huge.');
  return found;
};
try {
  const scaledReference = process.argv.includes('--scaled-reference');
  const args = process.argv.slice(2).filter((arg) => arg !== '--scaled-reference');
  const pos = args.indexOf('--radii');
  const profile = pos < 0 ? undefined : args.splice(pos, 2)[1];
  if (pos >= 0 && !profile) throw new Error('--radii needs a JSON profile file.');
  const radii = profile ? readRadii(JSON.parse(readFileSync(profile, 'utf8'))) : {};
  const [file, attacker, defender, ...extra] = args;
  if (!file || extra.length)
    throw new Error('Usage: pnpm move:clips <move.json> [attacker-size defender-size] [--scaled-reference]');
  const raw: unknown = JSON.parse(readFileSync(file, 'utf8'));
  const read = readMove(raw);
  if (!read.ok) throw new Error(read.problems.join('\n'));
  const attackerSize = size(attacker),
    defenderSize = size(defender);
  let rows = 0;
  const playable = read.move.results.some((r) => r.poses.length > 0);
  const scan = scanMove(read.move, { attackerSize, defenderSize, radii, scaledReference });
  // Only the explicit scaled diagnostic needs a second pass over the sampled warnings.
  const samples = scaledReference ? [...scan] : scan;
  for (const span of intervals(samples)) {
    console.log(
      `${read.move.id} [${span.outcome} ${span.from.toFixed(3)}–${span.to.toFixed(3)} s]: ${describeOverlap(span.worst)}`
    );
    rows++;
  }
  if (!playable) console.log('No authored poses to inspect.');
  const rigLabel = scaledReference
    ? `scaled reference rigs: ${REFERENCE_HEIGHTS[attackerSize].toFixed(2)} m / ${REFERENCE_HEIGHTS[defenderSize].toFixed(2)} m`
    : '1.80 m reference rigs';
  console.log(
    `${rows} capsule overlap intervals (${rigLabel}, ${attackerSize}/${defenderSize} poses). Not a mesh test.`
  );
  if (scaledReference) {
    const peaks = worstFloorViolations(samples);
    for (const p of peaks)
      console.log(
        `${read.move.id} [${p.outcome} ${p.seconds.toFixed(3)} s, ${p.pose}]: ${p.who}'s ${p.part.replaceAll('_', ' ')} capsule extends ${(p.depthMetres * 100).toFixed(1)} cm below mat (allowance ${(p.allowanceMetres * 100).toFixed(1)} cm).`
      );
    console.log(
      `${peaks.length} advisory floor-envelope peaks (at most one per outcome/role; not a mesh or ring test).`
    );
  }
} catch (err) {
  console.error(err instanceof Error ? err.message : String(err));
  process.exitCode = 1;
}
