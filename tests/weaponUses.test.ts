import { describe, expect, it } from 'vitest';
import { GROUND_WEAPON_USES, GROUND_WEAPONS } from '../src/data/roster';
import { gameState } from '../src/systems/gameState';

describe('weapons picked up off the ground', () => {
  it('last more than one swing', () => {
    expect(GROUND_WEAPON_USES).toBeGreaterThan(1);
    for (const w of GROUND_WEAPONS) expect(w.maxDurability).toBe(GROUND_WEAPON_USES);
  });
  it('wear down a use at a time and only go away when the last use is spent', () => {
    gameState.data.weapons = [];
    const { uid } = gameState.pickupGroundWeapon('folding_chair');
    for (let n = 1; n < GROUND_WEAPON_USES; n++) expect(gameState.consumeWeaponUse(uid!).broken).toBe(false);
    expect(gameState.consumeWeaponUse(uid!).broken).toBe(true);
    expect(gameState.data.weapons).toHaveLength(0);
  });
});
