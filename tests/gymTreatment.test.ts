import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { renderGym } from '../src/ui/screens/firstGym';
import { gameState } from '../src/systems/gameState';
import { makeGymCareer, restoreGymCareer } from '../src/systems/state/firstGym';
import { FIRST_GYM_STARTERS } from '../src/data/firstGym';
import { WRESTLER_TEMPLATES, ITEMS } from '../src/data/roster';
import { recordMatchInjuries, injuryStrength } from '../src/systems/injuries';

vi.mock('../src/ui/wrestlerFaces', () => ({ paintFace: vi.fn() }));
vi.mock('../src/systems/audio', () => ({ sound: { playSfx: vi.fn() } }));

class FakeElement {
  innerHTML = '';
  hidden = false;
  disabled = false;
  type = '';
  className = '';
  textContent = '';
  dataset: Record<string, string> = {};
  children: FakeElement[] = [];
  onclick?: () => void;
  append(...nodes: FakeElement[]) {
    this.children.push(...nodes);
  }
  replaceChildren(...nodes: FakeElement[]) {
    this.children = nodes;
  }
  setAttribute() {}
}
class FakeRoot extends FakeElement {
  private readonly nodes = new Map<string, FakeElement>();
  querySelector(selector: string) {
    let node = this.nodes.get(selector);
    if (!node) {
      node = new FakeElement();
      this.nodes.set(selector, node);
    }
    return node;
  }
}

function buildGym() {
  const root = new FakeRoot();
  const render = () => {
    root.querySelector('.gym-rivals').replaceChildren();
    root.querySelector('.gym-treatment').replaceChildren();
    Reflect.apply(renderGym, undefined, [{ root, startCustomMatch: vi.fn(), renderOverworldHUD: render }]);
  };
  const treatment = () => root.querySelector('.gym-treatment');
  const action = () => treatment().children.find((node) => node.type === 'button');
  render();
  expect(gameState.data.activeGoalOffer?.completed).toBe(false);
  expect(gameState.saveNow).toHaveBeenCalledOnce();
  vi.mocked(gameState.saveNow).mockClear();
  return { root, render, treatment, action };
}
function hero() {
  const h = gameState.data.wrestlers[gameState.data.rosterIds[0]];
  if (!h) throw Error('missing actual gym captain');
  return h;
}
function injure() {
  recordMatchInjuries(gameState.data, [{ templateId: hero().id, injury: 'sprained_wrist' }]);
  expect(injuryStrength(hero())).toBeLessThan(1);
}
beforeEach(() => {
  vi.stubGlobal('document', { createElement: () => new FakeElement() });
  vi.spyOn(gameState, 'saveNow').mockResolvedValue();
  const chosen = structuredClone(WRESTLER_TEMPLATES.rocco);
  [chosen.appearance.model, chosen.name] = FIRST_GYM_STARTERS[0];
  gameState.data = makeGymCareer(chosen, 'Gym Treatment Test');
  gameState.screen = 'playing';
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

test('a real ring injury has a reachable existing one-kit treatment in the gym', () => {
  injure();
  const ui = buildGym();
  expect(hero().injuries).toEqual(['sprained_wrist']);
  expect(gameState.data.inventory.neck_brace).toBe(1);
  expect(ui.root.innerHTML).toContain('gym-treatment');
  expect(ui.treatment().hidden).toBe(false);
  expect(ui.action()?.textContent).toContain('Use Physio Kit');
  const oldButton = ui.action();
  const cash = gameState.data.cash;
  oldButton?.onclick?.();
  expect(hero().injuries).toEqual([]);
  expect(injuryStrength(hero())).toBe(1);
  expect(gameState.data.inventory.neck_brace).toBe(0);
  expect(gameState.data.cash).toBe(cash);
  expect(gameState.saveNow).toHaveBeenCalledOnce();
  expect(ui.treatment().hidden).toBe(false);
  expect(ui.treatment().children[0].textContent).toContain('Fit to fight; no treatment needed');
  oldButton?.onclick?.();
  expect(gameState.saveNow).toHaveBeenCalledOnce();
});

test('an old injured gym save without a kit can buy and use in one action at the existing price', () => {
  injure();
  gameState.data.inventory.neck_brace = 0;
  gameState.data.cash = ITEMS.neck_brace.cost;
  const saved = structuredClone(gameState.data);
  expect(restoreGymCareer(saved)).toBe(true);
  gameState.data = saved;
  const ui = buildGym();
  const treat = ui.action();
  expect(treat?.textContent).toBe('Treat injuries ($55)');
  treat?.onclick?.();
  expect(gameState.data.cash).toBe(0);
  expect(gameState.data.inventory.neck_brace).toBe(0);
  expect(hero().injuries).toEqual([]);
  expect(injuryStrength(hero())).toBe(1);
  expect(gameState.saveNow).toHaveBeenCalledOnce();
  treat?.onclick?.();
  expect(gameState.data.cash).toBe(0);
  expect(gameState.data.inventory.neck_brace).toBe(0);
  expect(hero().injuries).toEqual([]);
  expect(ui.action()).toBeUndefined();
  expect(gameState.saveNow).toHaveBeenCalledOnce();
});

test('no unaffordable or healthy treatment action can change the save', () => {
  const ui = buildGym();
  expect(ui.treatment().hidden).toBe(false);
  expect(ui.treatment().children[0].textContent).toContain('Physio Kit ($55)');
  expect(ui.action()).toBeUndefined();
  injure();
  gameState.data.cash = 54;
  gameState.data.inventory.neck_brace = 0;
  ui.render();
  expect(ui.action()?.disabled).toBe(true);
  expect(ui.treatment().children.at(-1)?.textContent).toContain('Need $1 more');
  ui.action()?.onclick?.();
  expect(gameState.data.cash).toBe(54);
  expect(hero().injuries).toEqual(['sprained_wrist']);
  expect(gameState.saveNow).not.toHaveBeenCalled();
});

test('neck injury is treated by the same item and a stale lobby click cannot treat during a bout', () => {
  hero().neckInjury = true;
  injure();
  const ui = buildGym();
  expect(ui.treatment().children[0].textContent).toContain('NECK INJURY');
  const action = ui.action();
  gameState.screen = 'battle';
  action?.onclick?.();
  expect(gameState.data.inventory.neck_brace).toBe(1);
  expect(hero().neckInjury).toBe(true);
  expect(gameState.saveNow).not.toHaveBeenCalled();
  gameState.screen = 'playing';
  ui.render();
  ui.action()?.onclick?.();
  expect(hero().neckInjury).toBe(false);
  expect(hero().injuries).toEqual([]);
  expect(gameState.data.inventory.neck_brace).toBe(0);
});

test('gym shows actual purse and free training before booking, plus current manager rates only when active', () => {
  const ui = buildGym();
  const text = () =>
    ui.root
      .querySelector('.gym-purse')
      .children.map((n) => n.textContent)
      .join(' ');
  expect(text()).toContain('Win: +$120 · Loss: −$28');
  expect(text()).toContain('Training is free and awards XP, not cash');
  expect(text()).not.toContain('Eddie Vane');
  gameState.data.activeManagerId = 'eddie_vane';
  gameState.data.salaryMultiplier = 1.15;
  ui.render();
  expect(text()).toContain('Win: +$186 · Loss: −$28');
  expect(text()).toContain('salary 115%');
  expect(text()).toContain('Eddie Vane');
});
