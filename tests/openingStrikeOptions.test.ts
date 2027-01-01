import { expect, test } from 'vitest';
import { MoveCatalogue, matchSpec } from '../src/data/moveFile/catalogue';
import { readyOpeningStrikes, openingStrikePage } from '../src/scenes/battle/openingStrikeOptions';
import { whyNot } from '../src/systems/moveRules';
import jab from '../moves/quick_jabs.json';
import chop from '../moves/knife_edge_chop.json';
import dropkick from '../moves/dropkick.json';
import stomp from '../moves/stomp.json';
import headbutt from '../moves/headbutt.json';
import lowBlow from '../moves/low_blow.json';

test('opening list uses the same Ready source files and current standing typed eligibility, not hard-coded jab', () => {
  const catalogue = new MoveCatalogue();
  for (const m of [jab, chop, dropkick, stomp, { ...headbutt, status: 'draft' }, lowBlow])
    expect(catalogue.put(m).ok).toBe(true);
  const known = Array.from(catalogue.all()).map(matchSpec);
  const me = { sta: 100, maxSta: 100, momentum: 10, injury: null, onTop: false };
  const opponent = { stance: 'up' as const, hpRatio: 1, staRatio: 1 };
  const offers = readyOpeningStrikes(known, catalogue, (m) => whyNot(m, me, opponent));
  expect(offers.map((m) => m.id)).toEqual(['quick_jabs', 'knife_edge_chop']);
  expect(readyOpeningStrikes(known, catalogue, (m) => whyNot(m, { ...me, sta: 4 }, opponent)).map((m) => m.id)).toEqual(
    ['quick_jabs']
  );
  expect(readyOpeningStrikes(known, catalogue, (m) => whyNot(m, me, { ...opponent, stance: 'down' }))).toEqual([]);
  const oldClip = { ...matchSpec(catalogue.get('quick_jabs')!), id: 'old_unverified_clip' };
  expect(readyOpeningStrikes([oldClip], catalogue, () => null)).toEqual([]);
});

test('social page remains first and all legal attacks are reachable via bounded pages', () => {
  const attacks = ['jab', 'chop', 'kick', 'forearm', 'headbutt', 'heavy forearm'];
  expect(openingStrikePage(attacks, 0)).toEqual({ index: 0, pages: 3, entries: [] });
  expect(openingStrikePage(attacks, 1).entries).toEqual(attacks.slice(0, 3));
  expect(openingStrikePage(attacks, 2).entries).toEqual(attacks.slice(3));
  expect(openingStrikePage(attacks, 3).index).toBe(0);
  expect(openingStrikePage([], 4)).toEqual({ index: 0, pages: 1, entries: [] });
});
