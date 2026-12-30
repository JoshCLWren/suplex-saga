import { readdirSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { readMove } from '../src/data/moveFile/check';
import { move } from '../src/data/moveFile/move';
import { toJsonSchema } from '../src/data/moveFile/schema';

const files = readdirSync('moves').filter((f) => f.endsWith('.json') && !f.endsWith('.schema.json'));
const load = (file: string): unknown => JSON.parse(readFileSync(`moves/${file}`, 'utf8'));
// the body slam the checker tests pick apart: written by hand, with steps and a size override
const sample = (): unknown => JSON.parse(readFileSync('tests/fixtures/body_slam.json', 'utf8'));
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
  const broken = JSON.stringify(sample())
    .replace('"part":"upper_back"', '"part":"back"')
    .replace('"impact":{', '"toString":2,"speed":2,"impact":{');
  const found = problems(JSON.parse(broken)).join('\n');
  expect(found).toContain('.part: expected one of head');
  expect(found).toContain('.speed: unknown field');
  expect(found).toContain('.toString: unknown field');
});

test('a ready move needs every outcome, in time order; drafts can be incomplete', () => {
  const read = readMove(sample());
  if (!read.ok) throw new Error('example is broken');
  const [hit] = read.move.results;
  const poses = [...hit.poses].reverse();
  const found = problems({ ...read.move, status: 'ready', results: [{ ...hit, poses }] }).join('\n');
  expect(found).toContain('must come after');
  expect(found).toContain('needs a "miss" result');
  const empty = problems({ ...read.move, status: 'ready', results: [], sizeOverrides: [] }).join('\n');
  expect(empty).toContain('needs a "hit" result');
  expect(empty).toContain('needs a "miss" result');
  expect(empty).toContain('needs a "blocked" result');
  expect(problems({ ...read.move, status: 'draft', results: [], sizeOverrides: [] })).toEqual([]);
  const multi = problems({ ...read.move, status: 'ready', results: [{ ...hit, poses: [...hit.poses] }] }).join('\n');
  expect(multi).toContain('needs a "miss" result');
  expect(multi).toContain('needs a "blocked" result');
  expect(problems({ ...read.move, status: 'draft', results: [hit] })).toEqual([]);
  const emptyTrack = read.move.results.map((r) => (r.id === 'blocked' ? { ...r, poses: [] } : r));
  expect(problems({ ...read.move, status: 'ready', results: emptyTrack }).join('\n')).toContain(
    'the first pose must be at 0 seconds.'
  );
});

const example = () => {
  const read = readMove(sample());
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
  file.rules.foe.push('standing');
  const found = problems(file).join('\n');
  expect(found).toContain('hips are below the mat');
  expect(found).toContain('comes before fromPose');
  expect(found).toContain('two contacts are called');
  expect(found).toContain('"standing" appears twice');
});

test('a foot that creeps, or slides only for one pairing of sizes, is caught', () => {
  const creeping = example();
  const poses = creeping.results[0].poses;
  poses.forEach((p, i) => {
    const to = p.defender.leftFoot.target;
    if (to.kind === 'space' && to.up === 0 && i < 4) to.forward += 0.03 * i;
  });
  expect(problems(creeping).join('\n')).toContain('defender.leftFoot slides');

  const sized = example();
  const lift = sized.results[0].poses.find((p) => p.id === 'lift');
  if (!lift) throw new Error('no lift pose');
  const man = structuredClone(lift.attacker);
  if (man.leftFoot.target.kind !== 'space') throw new Error('expected a planted foot');
  man.leftFoot.target.forward += 0.4;
  sized.sizeOverrides.push({
    result: 'hit',
    pose: 'lift',
    who: 'attacker',
    attackerSize: 'small',
    defenderSize: 'huge',
    man,
  });
  expect(problems(sized).join('\n')).toContain('attacker.leftFoot slides');
});

test('starting places and held poses must make sense', () => {
  const file = example();
  file.category = 'diving';
  expect(problems(file).join('\n')).toContain('starts with the attacker on the turnbuckle');
  file.category = 'hold';
  expect(problems(file).join('\n')).toContain('a hold needs a "heldPose"');
  file.results[0].heldPose = 'recover';
  expect(problems(file).join('\n')).toContain('release poses after');
});

test('numeric limits, ID patterns and unknown variant kinds are rejected before load', () => {
  const long = example();
  long.results[0].poses[1].seconds = 31;
  expect(problems(long).join('\n')).toContain('at most 30');

  const stamina = example();
  stamina.rules.stamina = -1;
  expect(problems(stamina).join('\n')).toContain('at least 0');

  const badId = example();
  badId.results[0].poses[0].id = 'Bad ID';
  expect(problems(badId).join('\n')).toContain('expected text like ^[a-z][a-z0-9_]*$');

  const badKind = example();
  const [result, ...otherResults] = badKind.results;
  const [pose, ...otherPoses] = result.poses;
  const malformed = {
    ...badKind,
    results: [
      {
        ...result,
        poses: [
          {
            ...pose,
            attacker: { ...pose.attacker, leftHand: { ...pose.attacker.leftHand, target: { kind: 'weird' } } },
          },
          ...otherPoses,
        ],
      },
      ...otherResults,
    ],
  };
  expect(problems(malformed).join('\n')).toContain('.attacker.leftHand.target: expected "kind" to be one of');
});

test('a planted foot may roll onto another contact part, but a real slide is still caught', () => {
  const file = example();
  const poses = file.results[0].poses;
  for (const p of poses) {
    p.attacker.leftFoot.target = { kind: 'space', from: 'start', forward: 0.1, up: 0, right: -0.2 };
    p.attacker.leftFoot.slides = 'no';
    p.attacker.leftFoot.touches = 'sole';
  }
  poses[1].attacker.leftFoot.touches = 'toes';
  poses[1].attacker.leftFoot.target = { kind: 'space', from: 'start', forward: 0.28, up: 0, right: -0.2 };
  expect(problems(file)).toEqual([]);
  const excessive = structuredClone(file);
  excessive.results[0].poses[1].attacker.leftFoot.target = {
    kind: 'space',
    from: 'start',
    forward: 0.41,
    up: 0,
    right: -0.2,
  };
  expect(problems(excessive).join('\n')).toContain('attacker.leftFoot slides');
  poses[2].attacker.leftFoot.target = { kind: 'space', from: 'start', forward: 0.2, up: 0, right: -0.2 };
  poses[2].attacker.leftFoot.touches = 'sole';
  expect(problems(file).join('\n')).toContain('attacker.leftFoot slides');
});

test('a size override cannot take a diver off the turnbuckle, or lift anyone else onto it', () => {
  const read = readMove(load('top_rope_splash.json'));
  if (!read.ok) throw new Error('example is broken');
  const dive = structuredClone(read.move);
  const [hit] = dive.results;
  const man = structuredClone(hit.poses[0].attacker);
  man.hips = { from: 'start', forward: -0.4, up: 0.95, right: 0 };
  const where = {
    result: hit.id,
    pose: hit.poses[0].id,
    who: 'attacker',
    attackerSize: 'small',
    defenderSize: 'huge',
  } as const;
  dive.sizeOverrides.push({ ...where, man });
  expect(problems(dive).join('\n')).toContain('starts with the attacker on the turnbuckle');

  const slam = example();
  const high = structuredClone(slam.results[0].poses[0].attacker);
  high.hips.up = 2;
  slam.sizeOverrides.push({ ...where, pose: slam.results[0].poses[0].id, man: high });
  expect(problems(slam).join('\n')).toContain('only a diving move');
});
