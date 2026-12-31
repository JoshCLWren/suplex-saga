import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSync } from 'esbuild';
import { expect, test } from 'vitest';
import {
  assembleTracks,
  compileSectionsWithProvenance,
  materializationBudget,
  oneIntermediate,
  resolveDefinitions,
  solveContacts,
  type Section,
} from '../choreography';

const root = new URL('../', import.meta.url);
const allowed = new Set([
  'choreography/index.ts',
  'tools/choreography/materialization.ts',
  'tools/choreography/referenceGraph.ts',
  'tools/choreography/timeline.ts',
  'tools/choreography/tracks.ts',
  'tools/choreography/intermediateActions.ts',
  'src/choreography/contactSolver.ts',
]);

/** TypeScript's file closure includes type-only dependencies; esbuild's graph includes runtime dependencies.
 * Deliberately reject new modules until added to the reviewed portable boundary. */
test('public core dependency closure contains only the reviewed portable modules', () => {
  const cwd = fileURLToPath(root);
  const files = execFileSync(
    './node_modules/.bin/tsc',
    ['--project', 'choreography/tsconfig.json', '--listFilesOnly'],
    {
      cwd,
      encoding: 'utf8',
    }
  )
    .trim()
    .split(/\r?\n/);
  const core = files
    .filter((file) => !/\/node_modules\/.*typescript[^/]*\/lib\/lib\.[^/]+\.d\.ts$/.test(file.split(sep).join('/')))
    .map((file) => relative(cwd, file).split(sep).join('/'));
  expect(new Set(core)).toEqual(new Set([...allowed, 'choreography/platform.d.ts']));
  const bundle = buildSync({
    absWorkingDir: cwd,
    entryPoints: ['choreography/index.ts'],
    bundle: true,
    write: false,
    metafile: true,
    platform: 'neutral',
    format: 'esm',
  });
  expect(new Set(Object.keys(bundle.metafile.inputs))).toEqual(allowed);
  for (const out of Object.values(bundle.metafile.outputs)) expect(out.imports).toEqual([]);
  for (const path of allowed) {
    const source = readFileSync(new URL(path, root), 'utf8');
    expect(source, path + ' dynamic imports or require').not.toMatch(/\b(?:import|require)\s*\(/);
    expect(source, path + ' explicit ambient declarations').not.toMatch(/\/\/\/\s*<reference\b/);
  }
});

test('entry exports compose graph, timeline origin, independent track, helper and contact APIs without domain types', () => {
  const budget = materializationBudget({ definitions: 4, entries: 4, keys: 4 });
  const poses = resolveDefinitions<{ id: string; heading: number }, number>(
    [{ id: 'idle', heading: 0 }],
    'illustrative poses',
    4,
    (row) => row.heading,
    budget
  );
  const sections: Section<'linear'>[] = [
    { id: 'stand', timeline: [{ kind: 'key', id: 'start', seconds: 0, ease: 'linear', pose: 'idle' }] },
  ];
  const keys = compileSectionsWithProvenance(
    sections,
    poses,
    { maxDepth: 4, maxKeys: 4, minSeconds: 0, maxSeconds: 2 },
    budget
  )([{ kind: 'segment', ref: 'stand', prefix: 'entry' }]);
  expect(keys[0].origin.pose).toBe('idle');
  expect(budget.counts()).toEqual({ definitions: 2, entries: 2, keys: 2 });
  expect(
    assembleTracks(
      [
        {
          id: 'heading',
          actor: 'solo',
          channel: 'turn',
          keys: keys.map((k) => ({
            id: k.id,
            seconds: k.seconds,
            ease: k.ease,
            value: k.payload,
            source: k.origin.pose,
          })),
        },
      ],
      [{ actor: 'solo', channel: 'turn' }],
      { maxSeconds: 2, maxKeys: 4 }
    )[0].keys[0].value
  ).toBe(0);
  expect(
    oneIntermediate([], { kind: 'turn', role: 'solo' }, sections[0], sections[0], () => ({
      status: 'unknown',
      reason: 'No geometry',
    }))
  ).toEqual([]);
  const solution = solveContacts({
    controls: [],
    contacts: [{ id: 'touch', a: 'hand', b: 'marker', tolerance: 0.001, hard: true, priority: 0, stiffness: 1 }],
    maxEvaluations: 2,
    maxRefinements: 1,
    evaluate: () => new Map(),
  });
  expect(solution.status).toBe('unknown');
});
