// Build with esbuild --platform=node --format=esm --packages=external to retain native Three modules.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { performance } from 'node:perf_hooks';
import { BODY_POINTS, ROLES } from '../../src/data/moveFile/body';
import { OUTCOMES } from '../../src/data/moveFile/move';
import { readMove } from '../../src/data/moveFile/check';
import { regionWeightThreshold } from './physicalBVH';
import { physicalExitCode } from './physicalBvhFindings';
import { physicalModel } from './physicalModel';
import { defaults, physicalScan, type PhysicalOptions, type ImpactProbe } from './physicalCheck';

async function main() {
  const [file, attacker, defender, ...args] = process.argv.slice(2);
  if (!file || !attacker || !defender)
    throw Error(
      'Usage: physical <move.json> <attacker-model-id> <defender-model-id> [--hz 15] [--outcome hit] [--key impact] [--probe attacker:right_foot:defender:head] [--reach] [--crossings] [--bvh] [--bvh-pair-budget 25000] [--strict-coverage] [--fail-fast]'
    );
  const options: PhysicalOptions = { ...defaults };
  const probes: ImpactProbe[] = [];
  let strictCoverage = false;
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--strict-coverage') {
      strictCoverage = true;
      options.bvh = true;
      continue;
    }
    if (arg === '--bvh') {
      options.bvh = true;
      continue;
    }
    if (arg === '--reach') {
      options.reach = true;
      continue;
    }
    if (arg === '--crossings') {
      options.crossings = true;
      continue;
    }
    if (arg === '--fail-fast') {
      options.failFast = true;
      continue;
    }
    const value = args[++i];
    if (!value) throw Error(`Missing ${arg} value`);
    if (arg === '--hz') options.hz = Number(value);
    else if (arg === '--bvh-pair-budget') {
      options.bvhPairBudget = Number(value);
      options.bvh = true;
    } else if (arg === '--floor-tolerance') options.floorTolerance = Number(value);
    else if (arg === '--contact-tolerance') options.contactTolerance = Number(value);
    else if (arg === '--ending-tolerance') options.endingTolerance = Number(value);
    else if (arg === '--overlap-tolerance') options.overlapTolerance = Number(value);
    else if (arg === '--key') options.key = value;
    else if (arg === '--outcome') {
      const outcome = OUTCOMES.find((x) => x === value);
      if (!outcome) throw Error('Invalid outcome');
      options.outcome = outcome;
    } else if (arg === '--probe') {
      const [r, p, s, q, ...extra] = value.split(':');
      const role = ROLES.find((x) => x === r),
        part = BODY_POINTS.find((x) => x === p),
        otherRole = ROLES.find((x) => x === s),
        otherPart = BODY_POINTS.find((x) => x === q);
      if (!role || !part || !otherRole || !otherPart || extra.length) throw Error('Invalid probe role:part:role:part');
      probes.push({ role, part, otherRole, otherPart });
    } else throw Error('Unknown flag: ' + arg);
  }
  options.probes = probes;
  if (options.bvh) options.bvhPairBudget ??= 25000;
  const raw = readFileSync(file);
  const data = readMove(JSON.parse(raw.toString()));
  if (!data.ok) throw Error(data.problems.join('; '));
  const started = performance.now(),
    [a, d] = await Promise.all([physicalModel(attacker), physicalModel(defender)]),
    loaded = performance.now();
  const findings = [...physicalScan(data.move, { attacker: a, defender: d }, options)];
  const samples = new Set(findings.map((f) => `${f.outcome}:${f.seconds}`)).size;
  if (!samples) throw Error('No samples matched requested scope');
  const failures = findings.filter((f) => f.status === 'fail').length;
  const report = {
    move: data.move.id,
    file,
    moveSha256: createHash('sha256').update(raw).digest('hex'),
    models: {
      attacker: { id: a.id, sha256: a.sha256, size: a.size },
      defender: { id: d.id, sha256: d.sha256, size: d.size },
    },
    options,
    samples,
    ...(strictCoverage ? { strictCoverage: true } : {}),
    ...(options.bvh ? { bvhRegionWeightExclusive: regionWeightThreshold } : {}),
    elapsedMs: { load: loaded - started, scan: performance.now() - loaded },
    status: failures ? 'fail' : 'unknown',
    reason: failures
      ? 'Measured sampled thresholds exceeded'
      : 'No measured failures; continuous geometry collision and excluded evidence unproven',
    findings,
  };
  console.log(JSON.stringify(report));
  process.exitCode = physicalExitCode(findings, strictCoverage);
}
main().catch((error: unknown) => {
  console.error(JSON.stringify({ status: 'unknown', reason: String(error) }));
  process.exitCode = 2;
});
