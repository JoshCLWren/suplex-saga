/**
 * pnpm move:solve <moves/id.json> [--out file] [--attacker id] [--defender id] [--outcome id] [--json report.json]
 *                 [--no-gate] [--jobs n]
 * Author-time pose correction: see solveMove.ts. Writes the corrected keys to a NEW move file (default
 * moves/<id>_solved.json, status draft, so the game does not offer it), then runs the gate on the original and on the
 * new file in both castings and prints the before and after. Tolerances and runtime code are untouched.
 */
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { readMove } from '../../src/data/moveFile/check';
import { judge } from './gateRules';
import { defaultOptions, preflightModel, preflightMove } from './preflightCore';
import type { MoveReport } from './preflightTypes';
import { beforeAfter, formatComparison, type Comparison } from './solveReport';
import type { Scene } from './solveCost';
import { nativeAvailable } from './nativePenetration';
import { useNativePenetration } from './preflightPenetration';
import { shiftsBetween, sizesOf, stageOne, stageTwo, type Applied } from './solveMove';

type Json = any;
const DEFAULT = { attacker: 'kojiro-sakamoto', defender: 'tane-whakatau' };
const VALUE = new Set(['--minutes', '--out', '--attacker', '--defender', '--outcome', '--json', '--jobs']);
const FLAG = new Set(['--ts', '--no-gate', '--worker', '--quiet']);

function parse(argv: string[]) {
  const values: Record<string, string> = {},
    flags = new Set<string>(),
    files: string[] = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (VALUE.has(a)) {
      if (argv[i + 1] === undefined) throw Error(`${a} needs a value`);
      values[a] = argv[++i];
    } else if (FLAG.has(a)) flags.add(a);
    else if (a.startsWith('--')) throw Error(`Unknown option ${a}`);
    else files.push(a);
  }
  if (files.length !== 1) throw Error('Give exactly one move file');
  return { values, flags, file: files[0] };
}

async function scene(ids: { attacker: string; defender: string }): Promise<Scene> {
  const load = new Map<string, ReturnType<typeof preflightModel>>();
  const model = (id: string) => load.get(id) ?? (load.set(id, preflightModel(id)), load.get(id)!);
  const castings = [];
  for (const c of [ids, { attacker: ids.defender, defender: ids.attacker }])
    castings.push({ ids: c, models: { attacker: await model(c.attacker), defender: await model(c.defender) } });
  return { castings, options: defaultOptions() };
}

/** Solve one result; the worker prints its corrected result (and overrides) as the last line. */
function solveOne(s: Scene, json: Json, outcome: string, log: (m: string) => void, minutes: number) {
  const applied: Applied[] = [];
  const stuck = new Set<string>();
  let out = stageOne(s, json, outcome, log, applied);
  out = stageTwo(s, out, outcome, log, applied, stuck, Date.now() + minutes * 60000);
  return { json: out, applied, stuck: [...stuck] };
}

function runWorker(
  bundle: string,
  args: string[]
): Promise<{ result: Json; overrides: Json[]; applied: Applied[]; stuck: string[] }> {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [bundle, ...args, '--worker'], { stdio: ['ignore', 'pipe', 'inherit'] });
    let text = '';
    child.stdout.on('data', (d) => (text += d));
    child.on('close', (code) => {
      const line = text.trim().split('\n').at(-1) ?? '';
      if (code !== 0) return reject(Error(`worker for ${args.join(' ')} exited ${code}`));
      try {
        resolve(JSON.parse(line));
      } catch {
        reject(Error(`worker for ${args.join(' ')} gave no result`));
      }
    });
  });
}

const gateReports = async (
  s: Scene,
  json: Json,
  file: string
): Promise<{ report: MoveReport; verdict: ReturnType<typeof judge> }[]> => {
  const read = readMove(json);
  const out = [];
  for (const c of s.castings) {
    const sha256 = createHash('sha256').update(JSON.stringify(json)).digest('hex');
    const report = preflightMove({ json, file, sha256 }, c.models, s.options);
    out.push({ report, verdict: judge(report, read.ok ? read.move : undefined) });
  }
  return out;
};

async function main() {
  const { values, flags, file } = parse(process.argv.slice(2));
  const ids = {
    attacker: values['--attacker'] ?? DEFAULT.attacker,
    defender: values['--defender'] ?? DEFAULT.defender,
  };
  const json: Json = JSON.parse(readFileSync(file, 'utf8'));
  const log = (m: string) => console.error(m);
  if (flags.has('--worker')) {
    // Screening only: every solved file is re-judged by the TypeScript gate.
    if (nativeAvailable() && !flags.has('--ts')) useNativePenetration(true);
    const s = await scene(ids);
    const outcome = values['--outcome']!;
    const solved = solveOne(s, json, outcome, log, Number(values['--minutes'] ?? 40));
    const result = solved.json.results.find((r: Json) => r.id === outcome);
    const overrides = (solved.json.sizeOverrides as Json[]).filter((o) => o.result === outcome);
    console.log(JSON.stringify({ result, overrides, applied: solved.applied, stuck: solved.stuck }));
    return;
  }
  const read = readMove(json);
  if (!read.ok) throw Error(`Not a valid move file: ${read.problems.join('; ')}`);
  const outcomes = (
    values['--outcome'] ? [values['--outcome']] : read.move.results.filter((r) => r.poses.length).map((r) => r.id)
  ) as string[];
  if ((json.sizeOverrides as Json[]).length)
    throw Error(
      'This file has sizeOverrides; the solver edits the base poses, which a size override would replace. Solve a copy without them.'
    );
  const bundle = process.argv[1];
  const common = ['--attacker', ids.attacker, '--defender', ids.defender, '--minutes', values['--minutes'] ?? '40'];
  log(`solving ${read.move.id}: ${outcomes.join(', ')} (one worker each)`);
  const jobs = Number(values['--jobs'] ?? 3);
  const done: Awaited<ReturnType<typeof runWorker>>[] = [];
  for (let i = 0; i < outcomes.length; i += jobs)
    done.push(
      ...(await Promise.all(
        outcomes.slice(i, i + jobs).map((o) => runWorker(bundle, [file, '--outcome', o, ...common]))
      ))
    );
  const solved: Json = structuredClone(json);
  const applied: Applied[] = [];
  const stuck: string[] = [];
  outcomes.forEach((o, i) => {
    const at = solved.results.findIndex((r: Json) => r.id === o);
    solved.results[at] = done[i].result;
    solved.sizeOverrides = [...solved.sizeOverrides.filter((x: Json) => x.result !== o), ...done[i].overrides];
    applied.push(...done[i].applied);
    stuck.push(...done[i].stuck);
  });
  const out = values['--out'] ?? path.join('moves', `${json.id}_solved.json`);
  // A move's id is its file name (the schema check insists), so the new file's name is its new id.
  solved.id = path.basename(out, '.json');
  if (solved.id === json.id) throw Error('--out must be a different file name from the move it corrects');
  solved.name = `${json.name} (solved)`;
  solved.status = 'draft';
  mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
  let text = JSON.stringify(solved, null, 2) + '\n';
  try {
    const prettier = await import('prettier');
    text = await prettier.format(text, { ...(await prettier.resolveConfig(out)), parser: 'json' });
  } catch {
    /* unformatted JSON is still valid */
  }
  writeFileSync(out, text);
  const back = readMove(JSON.parse(text));
  if (!back.ok) throw Error(`The solved file does not pass the schema: ${back.problems.join('; ')}`);
  const s = await scene(ids);
  const comparison: Comparison = {
    move: json.id,
    solvedFile: out,
    outcomes,
    shifts: shiftsBetween(json, solved, sizesOf(s)),
    applied,
    stuck,
    before: flags.has('--no-gate') ? undefined : beforeAfter(await gateReports(s, json, file), s),
    after: flags.has('--no-gate') ? undefined : beforeAfter(await gateReports(s, JSON.parse(text), out), s),
  };
  if (values['--json']) {
    mkdirSync(path.dirname(path.resolve(values['--json'])), { recursive: true });
    writeFileSync(values['--json'], JSON.stringify(comparison) + '\n');
  }
  if (!flags.has('--quiet')) console.log(formatComparison(comparison));
  process.exitCode = comparison.after?.every((c) => c.status === 'pass') === false ? 1 : 0;
}
main().catch((error) => {
  console.error(`move:solve could not run: ${error instanceof Error ? error.message : error}`);
  process.exitCode = 2;
});
