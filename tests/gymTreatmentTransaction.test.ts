import { expect, test, vi } from 'vitest';
import { gymCareerProfile } from '../src/data/gymProfiles';
import { ITEMS } from '../src/data/roster';
import { makeGymCareer } from '../src/systems/state/firstGym';
import { treatGymInjuries } from '../src/systems/state/gymTreatment';
import { GameStateManager } from '../src/systems/gameState';

function fixture(cash: number, kits: number) {
  const gs = new GameStateManager();
  gs.data = makeGymCareer(gymCareerProfile('kojiro-sakamoto'), 'Treatment test');
  gs.screen = 'playing';
  gs.data.cash = cash;
  gs.data.inventory.neck_brace = kits;
  const w = gs.getLeadWrestler();
  w.injuries = ['sprained_wrist', 'tweaked_back'];
  w.neckInjury = true;
  const saved: { cash: number; kits: number; injuries: unknown; neck: boolean }[] = [];
  const save = vi.spyOn(gs, 'saveNow').mockImplementation(async () => {
    saved.push({
      cash: gs.data.cash,
      kits: gs.data.inventory.neck_brace,
      injuries: [...w.injuries],
      neck: w.neckInjury,
    });
  });
  return { gs, w, saved, save };
}

test('no owned kit: one click pays existing price exactly once and saves only the cleared final state', () => {
  const cash = ITEMS.neck_brace.cost + 12;
  const { gs, w, saved, save } = fixture(cash, 0);
  expect(treatGymInjuries(gs, w.id, 'treat')).toBe(true);
  expect([gs.data.cash, gs.data.inventory.neck_brace, w.injuries, w.neckInjury]).toEqual([12, 0, [], false]);
  expect(saved).toEqual([{ cash: 12, kits: 0, injuries: [], neck: false }]);
  expect(treatGymInjuries(gs, w.id, 'treat')).toBe(false);
  expect(save).toHaveBeenCalledOnce();
});

test('owned kit: consume it with no cash debit, and reject stale Treat button', () => {
  const { gs, w, save } = fixture(1, 2);
  expect(treatGymInjuries(gs, w.id, 'treat')).toBe(false);
  expect(treatGymInjuries(gs, w.id, 'use')).toBe(true);
  expect([gs.data.cash, gs.data.inventory.neck_brace, w.injuries]).toEqual([1, 1, []]);
  expect(save).toHaveBeenCalledOnce();
});

test('insufficient cash, wrong lead and wrong screen do not buy or clear injuries', () => {
  const { gs, w, save } = fixture(ITEMS.neck_brace.cost - 1, 0);
  expect(treatGymInjuries(gs, w.id, 'treat')).toBe(false);
  expect(treatGymInjuries(gs, 'wrong-lead', 'treat')).toBe(false);
  gs.screen = 'title';
  expect(treatGymInjuries(gs, w.id, 'treat')).toBe(false);
  expect(w.injuries).toEqual(['sprained_wrist', 'tweaked_back']);
  expect(w.neckInjury).toBe(true);
  expect(gs.data.inventory.neck_brace).toBe(0);
  expect(gs.data.cash).toBe(ITEMS.neck_brace.cost - 1);
  expect(save).not.toHaveBeenCalled();
});
