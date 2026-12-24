import { beforeEach, describe, expect, it } from 'vitest';
import { WRESTLER_TEMPLATES } from '../src/data/roster';
import { createDefaultSave, gameState } from '../src/systems/gameState';

const look = (id: string) => gameState.inStableGear(id, WRESTLER_TEMPLATES[id].appearance);
const gear = (id: string) => [look(id).primaryColor, look(id).secondaryColor, look(id).bootColor];

describe('stable gear', () => {
  beforeEach(() => {
    gameState.data = createDefaultSave('rocco', 'IRON VANGUARD');
    gameState.data.rosterIds = ['rocco', 'kaito'];
  });

  it('dresses your crew like its captain', () => {
    expect(gear('kaito')).toEqual(gear('rocco'));
    expect(look('rocco').primaryColor).toBe(WRESTLER_TEMPLATES.rocco.appearance.primaryColor);
  });

  it('dresses a rival stable in one colour of its own', () => {
    // stables are drawn at random and can hold kaito, who this test has put on your crew
    const [first, second] = gameState.data.rivalStables[0].memberIds.filter((id) => !gameState.data.rosterIds.includes(id));
    expect(gear(second)).toEqual(gear(first));
    expect(look(first).primaryColor).toBe(gameState.data.rivalStables[0].accentColor);
  });

  it('lets you choose mixed gear instead', () => {
    gameState.data.teamColorId = 'mixed';
    expect(look('kaito')).toEqual(WRESTLER_TEMPLATES.kaito.appearance);
  });
});
