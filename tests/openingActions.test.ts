import { expect, test } from 'vitest';
import { openingActions } from '../src/ui/screens/openingActions';

const attacks = ['jab', 'chop', 'headbutt', 'kick'].map((id) => ({
  key: 'attack:' + id,
  label: id,
  sub: '4 stamina · DQ risk',
}));
const safe = (s: string) => s.replaceAll('<', '&lt;');

test('the first page is social and bell; later pages have only marked illegal strikes plus the bell', () => {
  const first = openingActions(attacks, 0, true, safe);
  expect(first.html).toContain('Shake Hands');
  expect(first.html).toContain('Wave Off');
  expect(first.html).toContain('Ring the Bell');
  expect(first.html).toContain('Attack Before Bell');
  expect(first.html).not.toContain('data-opening-attack');
  const second = openingActions(attacks, 1, true, safe);
  expect(second.html.match(/data-opening-attack/g)).toHaveLength(3);
  expect(second.html).toContain('attack%3Ajab');
  expect(second.html).toContain('DQ risk');
  expect(second.html).toContain('Ring the Bell');
  expect(second.html).not.toContain('Shake Hands');
  const last = openingActions(attacks, 2, true, safe);
  expect(last.html.match(/data-opening-attack/g)).toHaveLength(1);
  expect(last.html).toContain('Opening choices');
  expect(openingActions(attacks, 3, true, safe).index).toBe(0);
  expect(openingActions(attacks, 1, false, safe).html).not.toContain('data-opening-attack');
});
