import { readdirSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { readMove } from '../src/data/moveFile/check';
import { move } from '../src/data/moveFile/move';
import { toJsonSchema } from '../src/data/moveFile/schema';

const files = readdirSync('moves').filter((f) => f.endsWith('.json') && !f.endsWith('.schema.json'));
const load = (file: string): unknown => JSON.parse(readFileSync(`moves/${file}`, 'utf8'));
const problems = (value: unknown) => {
  const read = readMove(value);
  return read.ok ? [] : read.problems;
};

test.each(files)('%s is a sound move file', (file) => {
  expect(problems(load(file))).toEqual([]);
});

test('the published JSON schema matches the definition', async () => {
  const schema = {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    title: 'Suplex Saga move',
    ...toJsonSchema(move.spec),
  };
  await expect(`${JSON.stringify(schema, null, 2)}\n`).toMatchFileSnapshot('../moves/move.schema.json');
});

test('mistakes are named in words', () => {
  const broken = JSON.stringify(load('body_slam.json'))
    .replace('"part":"upper_back"', '"part":"back"')
    .replace('"impactPose":"impact"', '"impactPose":"impact","speed":2');
  const found = problems(JSON.parse(broken)).join('\n');
  expect(found).toContain('.part: expected one of head');
  expect(found).toContain('.speed: unknown field');
});

test('a ready move needs every outcome, in time order', () => {
  const read = readMove(load('body_slam.json'));
  if (!read.ok) throw new Error('example is broken');
  const [hit] = read.move.results;
  const poses = [...hit.poses].reverse();
  const found = problems({ ...read.move, status: 'ready', results: [{ ...hit, poses }] }).join('\n');
  expect(found).toContain('needs a "miss" result');
  expect(found).toContain('must come after');
});
