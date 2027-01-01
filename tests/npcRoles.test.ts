import { gymLadder } from '../src/systems/gymLadder';
import { expect, test } from 'vitest';
import data from '../npcs/roles.json';
import schema from '../npcs/roles.schema.json';
import { NPC_ROLES, isNpcModel } from '../src/data/npcRoles';
import { npcRolesSpec, readNpcRoles } from '../src/data/npcRoleSpec';
import { toJsonSchema } from '../src/data/moveFile/schema';
import { REFEREE_ASSET, REFEREE_TEXTURE } from '../src/data/refereeAsset';
import { REFEREE_ATLAS_PX_PER_METRE } from '../src/scenes/three/modelScale';
import { FIRST_GYM_POOL, FIRST_GYM_STARTERS, isGymBookableModel } from '../src/data/firstGym';
import {
  OPEN_POOL,
  OPEN_FIGHTER_POOL,
  PACKED_POOL,
  PACKED_FIGHTER_POOL,
  fighterPool,
  type PoolRow,
} from '../src/data/openPool';
import { drawCast } from '../src/data/openCast';
import { GameStateManager } from '../src/systems/gameState';
import { makeGymCareer } from '../src/systems/state/firstGym';
import { WRESTLER_TEMPLATES } from '../src/data/roster';

test('the shared role asset validates and generates the checked schema', () => {
  expect(readNpcRoles(data).ok).toBe(true);
  expect(schema).toEqual({
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    ...toJsonSchema(npcRolesSpec.spec),
  });
  expect(readNpcRoles({ ...data, speculativeShop: true }).ok).toBe(false);
  expect(NPC_ROLES.candidates.map(({ id }) => id)).toEqual([
    'vivienne-laurent',
    'julian-ashworth',
    'abena-mensah',
    'declan-doyle',
    'kojiro-takeda',
  ]);
  expect(NPC_ROLES.candidates.every((c) => !('model' in c) && !('atlas' in c))).toBe(true);
});

test('rejects identities colliding across roles, incorrect content versions and invalid official cells', () => {
  const bad = structuredClone(data);
  bad.candidates.push({ ...bad.candidates[0], id: bad.referee.id });
  bad.referee.atlas.texture = 'referee_wrong_12345678';
  bad.referee.atlas.columns = 3;
  bad.referee.atlas.feetY = 500;
  bad.referee.atlas.sheet = bad.referee.atlas.sheet.replace('8996d1cb', '00000000');
  const result = readNpcRoles(bad);
  expect(result.ok).toBe(false);
  if (result.ok) throw Error('expected invalid config');
  for (const message of [
    'unique',
    'must carry atlas content hash',
    'eight official gestures',
    'fit the cell',
    'version must match',
  ])
    expect(result.problems.join('\n')).toContain(message);
});

test('NPC role reservations are ineligible even if accidentally offered in a future packed catalogue', () => {
  const models = [NPC_ROLES.referee, ...NPC_ROLES.candidates];
  const npcRows: PoolRow[] = models.map(({ id, name }, cell) => [id, name, cell]);
  const oneFighter: PoolRow = ['a-real-fighter', 'Fighter', 1000];
  expect(fighterPool([...npcRows, oneFighter])).toEqual([oneFighter]);
  for (const { id } of models) {
    expect(isNpcModel(id)).toBe(true);
    expect(isGymBookableModel(id)).toBe(false);
    expect(FIRST_GYM_POOL.some(([fighter]) => fighter === id)).toBe(false);
    expect(FIRST_GYM_STARTERS.some(([fighter]) => fighter === id)).toBe(false);
    expect(OPEN_FIGHTER_POOL.some(([fighter]) => fighter === id)).toBe(false);
    expect(PACKED_FIGHTER_POOL.some(([fighter]) => fighter === id)).toBe(false);
    expect(drawCast(() => 0).includes(id)).toBe(false);
    expect(drawCast(() => 0.999).includes(id)).toBe(false);
  }
  // Current committed models and pack-order identities are untouched.
  expect(OPEN_FIGHTER_POOL).toEqual(OPEN_POOL);
  expect(PACKED_FIGHTER_POOL).toEqual(PACKED_POOL);
});

test('the active official keeps precisely the same live and generator atlas identity and calibration', () => {
  expect(REFEREE_ASSET).toEqual({
    id: 'darius-mistry',
    name: 'Darius Mistry',
    model: 'assets/3d/source-quality/darius-mistry.8996d1cb.glb',
    sheet: 'assets/3d/source-quality/darius-mistry.8996d1cb.referee-715d58e2.png',
    cell: 384,
    columns: 4,
    rows: 6,
    feet: 362 / 384,
    standingPx: 288,
    pixelsPerMetre: 159,
  });
  expect(REFEREE_TEXTURE).toBe('referee_darius_715d58e2');
  expect(REFEREE_ATLAS_PX_PER_METRE).toBe(REFEREE_ASSET.pixelsPerMetre);
});

test('actual first-gym booking rejects a reserved NPC identity even in a corrupted fighter slot', () => {
  const state = new GameStateManager();
  const hero = structuredClone(WRESTLER_TEMPLATES.rocco);
  [hero.appearance.model, hero.name] = FIRST_GYM_STARTERS[0];
  state.data = makeGymCareer(hero, 'Test gym');
  const rival = state.data.rivalStables.find((r) => r.id === gymLadder(state.data).next?.stable)!;
  const template = WRESTLER_TEMPLATES[rival.memberIds[0]];
  const original = template.appearance.model;
  try {
    expect(state.createMatchAgainstWrestler(template.id, rival.id, { forcedFormat: '1v1' })).not.toBeNull();
    for (const { id } of [NPC_ROLES.referee, ...NPC_ROLES.candidates]) {
      template.appearance.model = id;
      expect(state.createMatchAgainstWrestler(template.id, rival.id, { forcedFormat: '1v1' })).toBeNull();
      expect(state.lastBookingError).toContain('not yet ready');
    }
  } finally {
    template.appearance.model = original;
  }
});
