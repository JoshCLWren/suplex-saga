/**
 * pnpm move:preflight: one advisory choreography preflight over existing checks.
 * Usage: move:preflight [--all | moves/<id>.json ...] [--attacker id] [--defender id] [--outcome id] [--key id]
 *        [--airborne role:from-to:reason] [--hz n] [--json out.json] [--strict-unknown] [--quiet]
 *        [--changed base] [--gate]
 * --changed picks the moves/*.json files new or changed against base (no retroactive check of the rest).
 * --gate judges them by the collision gate in gateRules.ts in both castings (kojiro to tane, and tane to kojiro),
 * over every outcome at full sampling; it refuses --key, --outcome, --hz, --attacker and --defender because a
 * narrowed run is not evidence. Exit 1 on a blocker. With --json the receipt is what goes on the PR.
 * Exit: 0 no failures, 1 a failure (or an unknown with --strict-unknown), 2 the tool itself could not run.
 */
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { changedMoves } from './changedMoves';
import { readMove } from '../../src/data/moveFile/check';
import { BLOCKING, REQUIRED, judge } from './gateRules';
import { PENETRATION_PAIR_BUDGET, PENETRATION_TOLERANCE_M } from './penetration';
import { defaultOptions, preflightModel, preflightMove } from './preflightCore';
import { gateSummary, summary } from './preflightSummary';
import { APIS, emptyCounts, type GateEntry, type PreflightReport } from './preflightTypes';

const DEFAULT_MODEL = { attacker: 'kojiro-sakamoto', defender: 'tane-whakatau' };
const VALUE = new Set(['--airborne', '--attacker', '--defender', '--outcome', '--key', '--hz', '--json', '--changed']);
const FLAG = new Set(['--all', '--strict-unknown', '--quiet', '--gate']);

function parse(argv: string[]) {
  const values: Record<string, string> = {};
  const flags = new Set<string>();
  const files: string[] = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (VALUE.has(a)) {
      if (argv[i + 1] === undefined) throw Error(`${a} needs a value`);
      values[a] = argv[++i];
    } else if (FLAG.has(a)) flags.add(a);
    else if (a.startsWith('--')) throw Error(`Unknown option ${a}`);
    else files.push(a);
  }
  const sources = [flags.has('--all'), files.length > 0, values['--changed'] !== undefined].filter(Boolean).length;
  if (sources !== 1) throw Error('Give move files, or --all, or --changed <base>, and only one of them');
  if (flags.has('--gate'))
    for (const o of ['--key', '--outcome', '--hz', '--attacker', '--defender', '--airborne'])
      if (values[o] !== undefined) throw Error(`--gate refuses ${o}: a narrowed run is not evidence`);
  return {
    values,
    flags,
    files: flags.has('--all')
      ? listMoves()
      : values['--changed'] !== undefined
        ? changedMoves(values['--changed'])
        : files,
  };
}
const listMoves = () =>
  readdirSync('moves')
    .filter((f) => f.endsWith('.json'))
    .sort()
    .map((f) => path.join('moves', f));

async function run(argv: string[]) {
  const { values, flags, files } = parse(argv);
  const ids = {
    attacker: values['--attacker'] ?? DEFAULT_MODEL.attacker,
    defender: values['--defender'] ?? DEFAULT_MODEL.defender,
  };
  const options = defaultOptions();
  // --airborne attacker:0.4-0.9:jump, one span per run
  const span = values['--airborne']?.match(/^(attacker|defender):([\d.]+)-([\d.]+):(.+)$/);
  if (values['--airborne'] && !span) throw Error('--airborne needs role:from-to:reason');
  if (span)
    options.airborne = [{ role: span[1] as 'attacker', from: Number(span[2]), to: Number(span[3]), reason: span[4] }];
  if (values['--hz']) options.physical.hz = Number(values['--hz']);
  if (values['--outcome']) options.physical.outcome = values['--outcome'] as never;
  if (values['--key']) options.physical.key = values['--key'];
  const gate = flags.has('--gate');
  const castings = gate ? [ids, { attacker: ids.defender, defender: ids.attacker }] : [ids];
  const loaded = new Map<string, ReturnType<typeof preflightModel>>();
  const model = (id: string) => loaded.get(id) ?? (loaded.set(id, preflightModel(id)), loaded.get(id)!);
  const reports = [];
  const judged: GateEntry[] = [];
  for (const casting of castings) {
    const models = { attacker: await model(casting.attacker), defender: await model(casting.defender) };
    for (const file of files) {
      const raw = readFileSync(file);
      const json = JSON.parse(raw.toString());
      const sha256 = createHash('sha256').update(raw).digest('hex');
      const report = preflightMove({ json, file, sha256 }, models, options);
      reports.push(report);
      if (gate) {
        const read = readMove(json);
        judged.push({ casting, file, ...judge(report, read.ok ? read.move : undefined) });
      }
    }
  }
  const counts = emptyCounts();
  for (const r of reports) for (const k of Object.keys(counts) as (keyof typeof counts)[]) counts[k] += r.counts[k];
  const out: PreflightReport = {
    format: 1,
    tool: gate ? 'pnpm move:gate' : 'pnpm move:preflight',
    advisory: !gate,
    options: {
      ...ids,
      hz: options.physical.hz,
      outcome: values['--outcome'] ?? 'all',
      key: values['--key'] ?? 'all',
      ground: options.ground,
    },
    apis: APIS,
    status: counts.fail ? 'fail' : 'no-failures',
    counts,
    reports,
    ...(gate
      ? {
          gate: {
            status: judged.some((j) => j.status === 'block') ? ('block' as const) : ('pass' as const),
            base: values['--changed'] ?? null,
            castings,
            rules: {
              blocking: BLOCKING,
              requiredEvidence: REQUIRED,
              supportRequiredAt: 'held pose, and the last pose of an outcome that ends down',
              penetrationToleranceMetres: PENETRATION_TOLERANCE_M,
              penetrationPairBudget: PENETRATION_PAIR_BUDGET,
            },
            moves: judged,
          },
        }
      : {}),
  };
  if (values['--json']) {
    mkdirSync(path.dirname(path.resolve(values['--json'])), { recursive: true });
    writeFileSync(values['--json'], JSON.stringify(out, null, 2) + '\n');
  }
  if (!flags.has('--quiet')) console.log(summary(out));
  if (out.gate && !flags.has('--quiet')) console.log(gateSummary(out.gate));
  process.exitCode = out.gate
    ? out.gate.status === 'block'
      ? 1
      : 0
    : counts.fail || (flags.has('--strict-unknown') && counts.unknown)
      ? 1
      : 0;
}
run(process.argv.slice(2)).catch((error) => {
  console.error(`move:preflight could not run: ${error instanceof Error ? error.message : error}`);
  process.exitCode = 2;
});
