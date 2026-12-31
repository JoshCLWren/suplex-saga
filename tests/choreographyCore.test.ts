import { readdirSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { resolveDefinitions } from '../tools/choreography/referenceGraph';
import { compileSections, type Section, type TimelineEntry } from '../tools/choreography/timeline';

// A single dancer and optional shared prop marker, not a wrestling pair or a game outcome.
type Cue = {
  performer: { foot: 'left' | 'right'; yaw: number };
  prop: { id: string; cue: 'pick-up' | 'hold' | 'put-down' };
};
type NamedCue = { id: string; cue: Cue } | { id: string; base: string; yaw: number };
type Ease = 'counted' | 'accent';
const cues: NamedCue[] = [
  { id: 'ready', cue: { performer: { foot: 'left', yaw: 0 }, prop: { id: 'ribbon', cue: 'hold' } } },
  { id: 'turn', base: 'ready', yaw: 180 },
  { id: 'end', cue: { performer: { foot: 'right', yaw: 180 }, prop: { id: 'ribbon', cue: 'put-down' } } },
];
const lookup = (rows = cues) =>
  resolveDefinitions<NamedCue, Cue>(rows, 'cues', 4, (row, parent) => {
    if ('cue' in row) return row.cue;
    const inherited = parent(row.base);
    return { ...inherited, performer: { ...inherited.performer, yaw: row.yaw } };
  });

const sections: Section<Ease>[] = [
  {
    id: 'turnPhrase',
    timeline: [
      { kind: 'key', id: 'marker', seconds: 0, ease: 'counted', pose: 'ready' },
      { kind: 'key', id: 'turn', seconds: 1, ease: 'accent', pose: 'turn' },
    ],
  },
  { id: 'section', timeline: [{ kind: 'segment', ref: 'turnPhrase', offset: 1, prefix: 'a' }] },
];
const limits = { maxDepth: 4, maxKeys: 6, minSeconds: 0, maxSeconds: 60 };
const routine: TimelineEntry<Ease>[] = [
  { kind: 'segment', ref: 'section' },
  { kind: 'segment', ref: 'turnPhrase', offset: 3, prefix: 'b' },
  { kind: 'key', id: 'release', seconds: 5, ease: 'counted', pose: 'end' },
];

test('domain-neutral graph and timeline compose a solo cue and prop marker without wrestler roles', () => {
  const compile = compileSections(sections, lookup(), limits);
  const keys = compile(routine);
  expect(keys.map((k) => [k.id, k.seconds, k.ease, k.payload.performer.yaw, k.payload.prop.cue])).toEqual([
    ['a_marker', 1, 'counted', 0, 'hold'],
    ['a_turn', 2, 'accent', 180, 'hold'],
    ['b_marker', 3, 'counted', 0, 'hold'],
    ['b_turn', 4, 'accent', 180, 'hold'],
    ['release', 5, 'counted', 180, 'put-down'],
  ]);
  keys[0].payload.performer.yaw = 37;
  expect(keys[2].payload.performer.yaw).toBe(0);
  expect(compile(routine)[0].payload.performer.yaw).toBe(0);
  expect(compileSections([...sections].reverse(), lookup([...cues].reverse()), limits)(routine)).toEqual(
    compile(routine)
  );
});

test('generic reference graph rejects unused missing, duplicate, and cyclic definitions', () => {
  expect(() => lookup([...cues, { id: 'unused', base: 'unknown', yaw: 0 }])).toThrow(/cues: missing "unknown"/);
  expect(() => lookup([...cues, cues[0]])).toThrow(/cues: duplicate id "ready"/);
  expect(() => lookup([...cues, { id: 'loop', base: 'loop', yaw: 0 }])).toThrow(/cues: cycle loop -> loop/);
});

test('generic limits belong to the caller and reject ambiguous or invalid timelines', () => {
  const small = compileSections(sections, lookup(), { ...limits, maxKeys: 3 });
  expect(() => small(routine)).toThrow(/more than 3 expanded keys/);
  const compile = compileSections(sections, lookup(), limits);
  expect(() =>
    compile([
      { kind: 'segment', ref: 'turnPhrase' },
      { kind: 'segment', ref: 'turnPhrase', offset: 4 },
    ])
  ).toThrow(/duplicate key "marker"/);
  expect(() => compile([{ kind: 'key', id: 'bad', seconds: Number.NaN, ease: 'counted', pose: 'ready' }])).toThrow(
    /out of range/
  );
  expect(() => compile([{ kind: 'key', id: 'bad', seconds: -1, ease: 'counted', pose: 'ready' }])).toThrow(
    /out of range/
  );
  expect(
    compile([{ kind: 'key', id: 'differentDomainTime', seconds: 59, ease: 'counted', pose: 'ready' }])[0].seconds
  ).toBe(59);
});

test('portable core has no dependencies on game, move schema, or rendering modules', () => {
  const dir = new URL('../tools/choreography/', import.meta.url);
  const imports = (source: string) =>
    [...source.matchAll(/(?:\bfrom\s+|\bimport\s*(?:\(\s*)?|\brequire\s*\(\s*)['"]([^'"]+)['"]/g)].map(
      (match) => match[1]
    );
  const solverEdge = (name: string, specifier: string) =>
    name === 'correctionProposal.ts' && specifier === '../../src/choreography/contactSolver';
  const allowed = (name: string, specifier: string) => solverEdge(name, specifier) || /^\.\/[^/]+$/.test(specifier);
  // Deliberately rejected examples: no generic src path, external renderer, or unrelated importer.
  expect(allowed('correctionProposal.ts', '../../src/data/moveFile/move')).toBe(false);
  expect(allowed('correctionProposal.ts', '../../src/scenes/three/fromFile/pose')).toBe(false);
  expect(allowed('correctionProposal.ts', 'three')).toBe(false);
  expect(allowed('timeline.ts', '../../src/choreography/contactSolver')).toBe(false);
  const crossEdges: string[] = [];
  for (const name of readdirSync(dir).filter((f) => f.endsWith('.ts'))) {
    const source = readFileSync(new URL(name, dir), 'utf8');
    for (const specifier of imports(source)) {
      // The dry-run proposal delegates to the existing pure solver. Permit precisely that reviewed
      // cross-directory edge; do not allow a broader source/game or render dependency.
      if (solverEdge(name, specifier)) crossEdges.push(name + ' -> ' + specifier);
      expect(allowed(name, specifier), name + ' -> ' + specifier).toBe(true);
    }
  }
  expect(crossEdges).toEqual(['correctionProposal.ts -> ../../src/choreography/contactSolver']);
  const pure = new URL('../src/choreography/', import.meta.url);
  // Both numeric implementation modules are dependency-free. The public entry additionally
  // verifies its exact transitive type and runtime bundle closure in choreographyBoundary.test.
  for (const name of readdirSync(pure).filter((f) => f.endsWith('.ts'))) {
    const source = readFileSync(new URL(name, pure), 'utf8');
    expect(imports(source), name).toEqual([]);
    expect(source, name).not.toMatch(/\b(?:import|require)\s*\(/);
  }
});
