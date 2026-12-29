import { CATEGORIES } from '../../src/data/moveFile/move';
import type { DetailPanelOptions } from './editorDetailPanel';
import { syncMovePicker } from './editorDom';
import { editExistingRules } from './editorExistingRules';
import { action, choice, input, label, rulesForm, tag } from './editorRulesForm';

export function rulesPanel(mount: HTMLElement, o: Pick<DetailPanelOptions, 'current' | 'commit' | 'report'>) {
  const dialog = tag('dialog');
  dialog.setAttribute('aria-label', 'Move rules');
  dialog.style.cssText =
    'max-width:min(38rem,92vw);max-height:84dvh;overflow:auto;background:#162330;color:white;padding:1rem;';
  const name = input(''),
    category = choice(CATEGORIES),
    form = rulesForm('Move rules'),
    identity = tag('p'),
    notice = tag('p');
  notice.setAttribute('role', 'status');
  let original = o.current();
  const apply = action('Apply rules', () => {
    try {
      if (!original || o.current() !== original) throw new Error('The move changed. Close and reopen Move rules.');
      const next = editExistingRules(original, {
        name: name.value,
        category: category.value(),
        rules: form.read(original.rules),
      });
      if (next.move !== original) {
        o.commit(next.move);
        syncMovePicker(next.move);
      }
      dialog.close();
      o.report(
        (next.move === original ? 'No rule changes.' : 'Move rules updated as a draft.') +
          (next.warnings.length ? ' Fix before Ready: ' + next.warnings.join('; ') : '')
      );
    } catch (e) {
      notice.textContent = e instanceof Error ? e.message : String(e);
    }
  });
  dialog.append(
    tag('h2', 'Edit move rules'),
    identity,
    label('Display name', name),
    label('Category', category.el),
    form.group,
    notice,
    apply,
    action('Close', () => dialog.close())
  );
  document.body.append(dialog);
  const show = action('Move rules', () => {
    original = o.current();
    if (!original) {
      o.report('Open a move before editing its rules.');
      return;
    }
    identity.textContent = 'Move ID: ' + original.id + ' (stays unchanged)';
    name.value = original.name;
    category.el.value = original.category;
    form.set(original.rules);
    notice.textContent = '';
    dialog.showModal();
  });
  mount.append(show);
}
