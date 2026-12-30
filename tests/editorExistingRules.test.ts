import { expect, test } from 'vitest';
import fixture from './fixtures/body_slam.json';
import { readMove } from '../src/data/moveFile/check';
import type { Move } from '../src/data/moveFile/move';
import { editExistingRules } from '../tools/moves/editorExistingRules';
import { exportMove } from '../tools/moves/editorEdit';
import { markReady } from '../tools/moves/editorTimeline';

function original(): Move {
  const parsed = readMove(fixture);
  if (!parsed.ok) throw new Error(parsed.problems.join('\n'));
  return structuredClone(parsed.move);
}

test('rule edits preserve existing identity, all outcomes, props/contacts and size overrides', () => {
  const doc = original();
  doc.status = 'ready';
  const before = structuredClone(doc);
  const rules = { ...doc.rules, stamina: 7, momentum: 5, myStaminaMin: 12, foeHealthMax: 75, power: 4 };
  rules.foe = ['standing', 'turned_away'];
  const next = editExistingRules(doc, { name: 'Polished Slam', category: 'strike', rules });
  expect(next.warnings).toEqual([]);
  expect(next.move).toEqual({ ...before, name: 'Polished Slam', category: 'strike', rules, status: 'draft' });
  expect(next.move.id).toBe(before.id);
  expect(doc).toEqual(before);
  expect(readMove(next.move).ok).toBe(true);
});

test('unchanged metadata, including equivalent foe ordering, returns original without downgrading Ready', () => {
  const doc = original();
  doc.status = 'ready';
  doc.rules.foe = ['standing', 'turned_away'];
  expect(editExistingRules(doc, { ...doc, rules: { ...doc.rules, foe: ['turned_away', 'standing'] } }).move).toBe(doc);
});

test('ordinary invalid drafts remain editable with actionable warnings; Ready and export stay strict', () => {
  const doc = original();
  const broken = editExistingRules(doc, { ...doc, category: 'diving', rules: { ...doc.rules, foe: [] } });
  expect(broken.move.status).toBe('draft');
  expect(broken.warnings.join(' ')).toContain('diving move starts');
  expect(broken.warnings.join(' ')).toContain('name at least one position');
  const polished = editExistingRules(broken.move, {
    ...broken.move,
    name: 'Working Draft',
    rules: { ...broken.move.rules, power: 6 },
  });
  expect(polished.move.name).toBe('Working Draft');
  expect(polished.warnings).not.toHaveLength(0);
  expect(readMove(polished.move).ok).toBe(false);
  expect(() => markReady(polished.move)).toThrow();
  expect(() => exportMove(polished.move)).toThrow();
});

test('blank name, malformed numbers and ambiguous structural drafts cannot commit', () => {
  const doc = original();
  expect(() => editExistingRules(doc, { ...doc, name: '  ' })).toThrow(/display name/);
  expect(() => editExistingRules(doc, { ...doc, rules: { ...doc.rules, power: 11 } })).toThrow();
  expect(() => editExistingRules(doc, { ...doc, rules: { ...doc.rules, stamina: NaN } })).toThrow();
  doc.results[0].poses[1].id = doc.results[0].poses[0].id;
  expect(() => editExistingRules(doc, { ...doc, name: 'Ambiguous' })).toThrow(/two poses/);
});
