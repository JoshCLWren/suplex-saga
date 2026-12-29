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
    .replace('"impact":{', '"toString":2,"speed":2,"impact":{');
  const found = problems(JSON.parse(broken)).join('\n');
  expect(found).toContain('.part: expected one of head');
  expect(found).toContain('.speed: unknown field');
  expect(found).toContain('.toString: unknown field');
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

const example = () => {
  const read = readMove(load('body_slam.json'));
  if (!read.ok) throw new Error('example is broken');
  return structuredClone(read.move);
};

test('a sliding foot is caught unless it is meant', () => {
  const file = example();
  const after = file.results[0].poses[3].attacker.leftFoot;
  if (after.target.kind !== 'space') throw new Error('expected a planted foot');
  after.target.forward += 0.4;
  expect(problems(file).join('\n')).toContain('attacker.leftFoot slides');
  after.slides = 'yes';
  expect(problems(file).join('\n')).not.toContain('"load" to "lift"');
});

test('replacement poses and intervals are checked like the rest', () => {
  const file = example();
  file.sizeOverrides[0].man.hips.up = -1;
  const [contact] = file.results[0].contacts;
  [contact.fromPose, contact.toPose] = [contact.toPose, contact.fromPose];
  file.results[0].contacts.push(structuredClone(contact));
  file.rules.foe.push('up');
  const found = problems(file).join('\n');
  expect(found).toContain('hips are below the mat');
  expect(found).toContain('comes before fromPose');
  expect(found).toContain('two contacts are called');
  expect(found).toContain('"up" appears twice');
});
