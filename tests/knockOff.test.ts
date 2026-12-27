import { describe, expect, it } from 'vitest';
import { getMove } from '../src/data/moves';
import { fallCostsTurn, knockOff, type Faller } from '../src/systems/knockOff';
import { landChance, whyNot, type Mover, type Victim } from '../src/systems/moveRules';
import { KNOCK_OFF } from '../src/scenes/battle/tuning';

const shove = getMove('Shove Him Off');
const me: Mover = { sta: 100, maxSta: 100, momentum: 0, injury: null, onTop: false };
const perched: Victim = { stance: 'top', hpRatio: 1, staRatio: 1 };

describe('knocking a man off the top rope', () => {
  it('is offered only against a man up there', () => {
    expect(whyNot(shove, me, perched)).toBeNull();
    expect(whyNot(shove, me, { ...perched, stance: 'up' })).not.toBeNull();
  });

  it('has the same chance however fresh or worn he is', () => {
    expect(landChance(shove, me, perched)).toBe(KNOCK_OFF.chance);
    expect(landChance(shove, { sta: 10, maxSta: 100 }, { ...perched, hpRatio: 0.3 })).toBe(KNOCK_OFF.chance);
  });

  it('costs him exactly one turn once he is on the mat', () => {
    const man: Faller = { stance: 'top' };
    expect(knockOff(shove, man, true)).toBe(true);
    man.stance = 'down';
    expect(fallCostsTurn(man)).toBe(true);
    expect(fallCostsTurn(man)).toBe(false);
  });

  it('costs nothing for any other move, or against a man who was not up there', () => {
    const man: Faller = { stance: 'down' };
    expect(knockOff(getMove('Superplex'), man, true)).toBe(false);
    expect(knockOff(shove, man, false)).toBe(false);
    expect(fallCostsTurn(man)).toBe(false);
  });
});
