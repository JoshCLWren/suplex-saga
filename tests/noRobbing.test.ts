import { describe, expect, it } from 'vitest';
import { gameState } from '../src/systems/gameState';
import { postFightHtml, type PostFightUI } from '../src/ui/screens/postFight';

describe('nobody on the map can be robbed (#172)', () => {
  it('offers only to let a beaten man go', () => {
    const ui = { modalPayload: { postFight: { wrestlerId: 'missing', stableId: null, roomId: 'streets' } } };
    const html = postFightHtml(ui as unknown as PostFightUI);
    expect(html).toContain('btn-postfight-spare');
    expect(html).not.toMatch(/rob|wallet|\$\d/i);
  });

  it('replaces an old save goal that asked for a robbery', () => {
    const offer = gameState.ensureGoalOffer(true);
    (offer.bad as { kind: string }).kind = 'rob_rival';
    expect(gameState.ensureGoalOffer().bad.kind).not.toBe('rob_rival');
  });
});
