import { beforeEach, describe, expect, it } from 'vitest';
import { npcBlowDamage, recordBlow } from '../src/systems/brawl';
import { createDefaultSave } from '../src/systems/gameState';
import { getRelationshipReadonly } from '../src/systems/relationships';
import type { SaveData } from '../src/types';

let data: SaveData;
beforeEach(() => {
  data = createDefaultSave('rocco', 'IRON VANGUARD');
  // Stables are drawn at random, so make sure none of your men is also in a rival's
  const mine = ['rocco', 'bruno', 'kaito'];
  data.rivalStables = data.rivalStables.filter((r) => !r.memberIds.some((id) => mine.includes(id)));
  for (const id of mine) Object.assign(data.wrestlers[id], { stableId: 'player', loyalty: 80 });
});

describe('a blow outside the ring', () => {
  it('costs loyalty with the stablemate you hit and with the ones who hear about it', () => {
    const r = recordBlow(data, 'rocco', 'bruno', 'streets');
    expect(r.sameStable).toBe(true);
    expect(data.wrestlers.bruno.loyalty).toBeLessThan(data.wrestlers.kaito.loyalty);
    expect(data.wrestlers.kaito.loyalty).toBeLessThan(80);
    expect(data.wrestlers.rocco.loyalty).toBe(80);
  });

  it('counts the same between two men of a rival stable', () => {
    const [a, b] = data.rivalStables[0].memberIds;
    data.wrestlers[b].loyalty = 80;
    expect(recordBlow(data, a, b, 'arena').sameStable).toBe(true);
    expect(data.wrestlers[b].loyalty).toBeLessThan(80);
    expect(getRelationshipReadonly(data, a, b)?.grudgeLevel).toBeGreaterThan(0);
  });

  it('turns repeated fights into a rivalry for both men, whoever started it', () => {
    const rival = data.rivalStables[0].memberIds[0];
    for (let i = 0; i < 7; i++) recordBlow(data, rival, 'rocco', 'arena');
    expect(data.wrestlers.rocco.rivalIds).toContain(rival);
    expect(data.wrestlers[rival].rivalIds).toContain('rocco');
  });

  it('makes the friends of a rival you hit think less of you, but costs them no loyalty', () => {
    const [hit, friend] = data.rivalStables[0].memberIds;
    const before = data.wrestlers[friend].loyalty;
    recordBlow(data, 'rocco', hit, 'arena');
    expect(getRelationshipReadonly(data, 'rocco', friend)!.affinity).toBeLessThan(0);
    expect(data.wrestlers[friend].loyalty).toBe(before);
  });

  it('hurts more from a stronger man, and more with a weapon', () => {
    expect(npcBlowDamage(40)).toBeGreaterThan(npcBlowDamage(20));
    expect(npcBlowDamage(20, 4)).toBeGreaterThan(npcBlowDamage(20));
  });
});
