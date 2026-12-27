import { describe, expect, it } from 'vitest';
import { nextCityItem, useCityItem } from '../src/systems/cityItems';

const bag = (electrolyte: number, protein_shake: number, smelling_salts: number) => ({
  electrolyte,
  protein_shake,
  smelling_salts,
  neck_brace: 1,
});

describe('items used between matches', () => {
  it('gives back some health and spends one item', () => {
    const inv = bag(1, 1, 1);
    expect(useCityItem(inv, 40, 160)).toEqual({ item: 'electrolyte', hp: 80 });
    expect(inv).toEqual(bag(0, 1, 1));
    expect(useCityItem(inv, 80, 160)).toEqual({ item: 'protein_shake', hp: 128 });
    expect(useCityItem(inv, 128, 160)).toEqual({ item: 'smelling_salts', hp: 160 });
    expect(inv).toEqual(bag(0, 0, 0));
    expect(nextCityItem(inv)).toBeNull();
  });

  it('spends nothing at full health or when he is out', () => {
    const inv = bag(2, 0, 0);
    expect(useCityItem(inv, 160, 160)).toBeNull();
    expect(useCityItem(inv, 0, 160)).toBeNull();
    expect(inv).toEqual(bag(2, 0, 0));
  });
});
