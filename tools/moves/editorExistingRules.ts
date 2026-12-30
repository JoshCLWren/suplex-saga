import type { Move } from '../../src/data/moveFile/move';
import { readEditableMove } from './editorDraftRead';

export type RulesEdit = Pick<Move, 'name' | 'category' | 'rules'>;

/** Only metadata changes. Never rename the stable move ID or modify any posed outcome. */
export function editExistingRules(doc: Move, edit: RulesEdit) {
  const name = edit.name.trim();
  if (!name) throw new Error('Give the move a display name.');
  const next = { ...doc, name, category: edit.category, rules: structuredClone(edit.rules), status: 'draft' };
  const checked = readEditableMove(next);
  if (!checked.ok) throw new Error(checked.problems.join('\n'));
  const { rules } = checked.move;
  const same =
    name === doc.name &&
    checked.move.category === doc.category &&
    rules.stamina === doc.rules.stamina &&
    rules.momentum === doc.rules.momentum &&
    rules.foeHealthMax === doc.rules.foeHealthMax &&
    rules.myStaminaMin === doc.rules.myStaminaMin &&
    rules.power === doc.rules.power &&
    JSON.stringify([...rules.foe].sort()) === JSON.stringify([...doc.rules.foe].sort());
  return { move: same ? doc : checked.move, warnings: checked.warnings };
}
