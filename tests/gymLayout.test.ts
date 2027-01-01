import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { gymCareerProfile } from '../src/data/gymProfiles';
import { gameState } from '../src/systems/gameState';
import { gymLadder } from '../src/systems/gymLadder';
import { makeGymCareer } from '../src/systems/state/firstGym';
import { readFileSync } from 'node:fs';
import { matchFiles } from '../src/data/moveFile/catalogue';
import { PRACTICE_CHALLENGES } from '../src/systems/practice/catalogue';
import { renderGym } from '../src/ui/screens/firstGym';

vi.mock('../src/ui/wrestlerFaces', () => ({ paintFace: vi.fn() }));
vi.mock('../src/systems/audio', () => ({ sound: { playSfx: vi.fn() } }));

class Element {
  innerHTML = '';
  hidden = false;
  disabled = false;
  type = '';
  className = '';
  textContent = '';
  dataset: Record<string, string> = {};
  children: Element[] = [];
  open = false;
  onclick?: () => void;
  append(...nodes: Element[]) {
    this.children.push(...nodes);
  }
  setAttribute() {}
  replaceChildren(...nodes: Element[]) {
    this.children = nodes;
  }
}
class Root extends Element {
  private readonly nodes = new Map<string, Element>();
  querySelector(selector: string) {
    if (!this.nodes.has(selector)) this.nodes.set(selector, new Element());
    return this.nodes.get(selector)!;
  }
}

for (const id of new Set(PRACTICE_CHALLENGES.flatMap((c) => [...c.allowedMoves]))) {
  const result = matchFiles.put(JSON.parse(readFileSync('moves/' + id + '.json', 'utf8')), id + '.json');
  if (!result.ok) throw Error(result.problems.join('; '));
}

beforeEach(() => {
  vi.stubGlobal('document', { createElement: () => new Element() });
  vi.spyOn(gameState, 'saveNow').mockResolvedValue();
  gameState.data = makeGymCareer(gymCareerProfile('kojiro-sakamoto'), 'Gym');
  gameState.screen = 'playing';
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

test('primary booking row and training precede details; all other challengers remain accessible but locked', () => {
  const root = new Root();
  const start = vi.fn();
  Reflect.apply(renderGym, undefined, [{ root, startCustomMatch: start, renderOverworldHUD: vi.fn() }]);
  expect(root.innerHTML.indexOf('gym-primary-actions')).toBeLessThan(root.innerHTML.indexOf('gym-disclosures'));
  const next = gymLadder(gameState.data).next!;
  const booking = root.querySelector('.gym-rivals').children;
  const others = root.querySelector('.gym-other-rivals').children;
  expect(booking).toHaveLength(1);
  expect(booking[0]).toMatchObject({ disabled: false, dataset: { gymOpponent: next.id } });
  expect(others).toHaveLength(gymLadder(gameState.data).challengers.length - 1);
  expect(others.every((row) => row.disabled)).toBe(true);
  const practice = root.querySelector('.gym-drills').children[0];
  expect(practice).toMatchObject({
    disabled: false,
    dataset: { gymPractice: 'true' },
    textContent: 'Practice With Coach',
  });
  expect(root.querySelector('.gym-goal-summary').textContent).toContain('0/');
  expect(root.querySelector('.gym-money-details').open).toBe(false);
  booking[0].onclick?.();
  expect(start).toHaveBeenCalledOnce();
  expect(start.mock.calls[0][0].rivalStableId).toBe(next.stable);
  practice.onclick?.();
  expect(start).toHaveBeenCalledTimes(2);
  expect(start.mock.calls[1][0]).toMatchObject({
    practice: { challengeId: 'jab_and_move', interval: 0 },
    rewardCash: 0,
  });
});

test('treatment becomes visible when an actual injury exists and expanded sections survive a refresh', () => {
  const root = new Root();
  const render = () =>
    Reflect.apply(renderGym, undefined, [{ root, startCustomMatch: vi.fn(), renderOverworldHUD: vi.fn() }]);
  render();
  root.querySelector('.gym-standings').open = true;
  root.querySelector('.gym-goal-details').open = true;
  gameState.getLeadWrestler().injuries.push('sprained_wrist');
  render();
  expect(root.querySelector('.gym-standings').open).toBe(true);
  expect(root.querySelector('.gym-goal-details').open).toBe(true);
  expect(root.querySelector('.gym-money-details').open).toBe(true);
  expect(root.querySelector('.gym-money-summary').textContent).toContain('Treatment needed');
  expect(root.querySelector('.gym-treatment').children.some((node) => node.dataset.gymTreatment === 'use')).toBe(true);
});
