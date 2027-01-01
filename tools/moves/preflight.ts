/**
 * pnpm move:preflight: one advisory choreography preflight over existing checks.
 * Usage: move:preflight [--all | moves/<id>.json ...] [--attacker id] [--defender id] [--outcome id] [--key id]
 *        [--airborne role:from-to:reason] [--hz n] [--json out.json] [--strict-unknown] [--quiet]
 * Exit: 0 no failures, 1 a failure (or an unknown with --strict-unknown), 2 the tool itself could not run.
 */
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { defaultOptions, preflightModel, preflightMove } from './preflightCore';
import { summary } from './preflightSummary';
import { APIS, emptyCounts, type PreflightReport } from './preflightTypes';

const DEFAULT_MODEL = { attacker: 'kojiro-sakamoto', defender: 'tane-whakatau' };
const VALUE = new Set(['--airborne', '--attacker', '--defender', '--outcome', '--key', '--hz', '--json']);
const FLAG = new Set(['--all', '--strict-unknown', '--quiet']);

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
  if (flags.has('--all') === files.length > 0) throw Error('Give move files, or --all, and not both');
  return { values, flags, files: flags.has('--all') ? listMoves() : files };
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
  const [attacker, defender] = await Promise.all([preflightModel(ids.attacker), preflightModel(ids.defender)]);
  const models = { attacker, defender };
  const reports = files.map((file) => {
    const raw = readFileSync(file);
    return preflightMove(
      { json: JSON.parse(raw.toString()), file, sha256: createHash('sha256').update(raw).digest('hex') },
      models,
      options
    );
  });
  const counts = emptyCounts();
  for (const r of reports) for (const k of Object.keys(counts) as (keyof typeof counts)[]) counts[k] += r.counts[k];
  const out: PreflightReport = {
    format: 1,
    tool: 'pnpm move:preflight',
    advisory: true,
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
  };
  if (values['--json']) {
    mkdirSync(path.dirname(path.resolve(values['--json'])), { recursive: true });
    writeFileSync(values['--json'], JSON.stringify(out, null, 2) + '\n');
  }
  if (!flags.has('--quiet')) console.log(summary(out));
  process.exitCode = counts.fail || (flags.has('--strict-unknown') && counts.unknown) ? 1 : 0;
}
run(process.argv.slice(2)).catch((error) => {
  console.error(`move:preflight could not run: ${error instanceof Error ? error.message : error}`);
  process.exitCode = 2;
});
