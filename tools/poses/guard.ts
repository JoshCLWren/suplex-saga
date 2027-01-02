// pnpm guard:check [--out file.json] [model-id ...]
// Advisory: poses the real source-quality models with the game's own poser, reads the solved joints and reports
// where the elbows sit against the torso. Unknown is reported as unknown. Exits non-zero only if a model cannot load.
import { writeFileSync } from 'node:fs';
import { checkSolved, solvedEnvelope } from '../../src/systems/guardSkeleton';
import type { Breach } from '../../src/systems/guardValidator';
import { MODELS, frames } from './guardFrames';
import { loadModel } from './guardModel';

const excess = (b: Breach) => (b.value > b.max ? b.value - b.max : b.min - b.value);

async function run(ids: string[], out?: string) {
  const report: unknown[] = [];
  for (const id of ids) {
    const model = await loadModel(id);
    const list = frames();
    const solved = new Map(list.map((f) => [f.name, model.pose(f.pose)]));
    const envelope = solvedEnvelope(list.filter((f) => f.approved).map((f) => solved.get(f.name)!));
    for (const f of list) {
      const verdict = checkSolved(solved.get(f.name)!, f.context, envelope);
      const breaches = verdict.status === 'fail' ? verdict.breaches : [];
      const worst = breaches.sort((a, b) => excess(b) - excess(a))[0];
      const row = {
        model: id,
        frame: f.name,
        context: f.context,
        status: verdict.status,
        ...(verdict.status === 'unknown' ? { reasons: verdict.reasons } : {}),
        ...(worst
          ? {
              worst: {
                side: worst.side,
                axis: worst.axis,
                value: +worst.value.toFixed(2),
                min: +worst.min.toFixed(2),
                max: +worst.max.toFixed(2),
                excess: +excess(worst).toFixed(2),
              },
            }
          : {}),
        elbows:
          'measurements' in verdict
            ? verdict.measurements.map((m) => ({
                side: m.side,
                forward: +m.elbow.forward.toFixed(2),
                up: +m.elbow.up.toFixed(2),
                spread: +m.elbow.spread.toFixed(2),
                shoulderAngle: +m.shoulderAngle.toFixed(1),
                elbowAngle: +m.elbowAngle.toFixed(1),
              }))
            : undefined,
      };
      report.push(row);
      const detail = worst
        ? `${worst.side} ${worst.axis} ${worst.value.toFixed(2)} outside ${worst.min.toFixed(2)}..${worst.max.toFixed(2)}`
        : (row.reasons?.join('; ') ?? '');
      console.log(`${id.padEnd(18)} ${f.name.padEnd(26)} ${f.context.padEnd(8)} ${verdict.status.padEnd(8)} ${detail}`);
    }
  }
  if (out) writeFileSync(out, JSON.stringify(report, null, 1) + '\n');
}

const args = process.argv.slice(2);
const flag = args.indexOf('--out');
const out = flag >= 0 ? args.splice(flag, 2)[1] : undefined;
run(args.length ? args : MODELS, out).catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
