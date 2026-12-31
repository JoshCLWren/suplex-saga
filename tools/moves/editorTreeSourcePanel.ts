import { action, label, options, tag } from './editorRulesForm';
import { sourceVersions } from './editorTreeSourceStore';
import {
  SOURCE_FIELDS,
  proposeSourceEdit,
  sourceField,
  treeSourceSession,
  type SourceSelection,
  type SourceView,
} from './editorTreeSourceSession';
import type { EditedSource, SourceBundle } from './treeSourceEdit';

function download(value: unknown, name: string) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(value, null, 2) + '\n'], { type: 'application/json' }));
  const link = tag('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function treeSourcePanel(onChange: (view: SourceView, reopened?: boolean) => void) {
  const store = sourceVersions();
  let session: ReturnType<typeof treeSourceSession> | undefined;
  let proposal: EditedSource | undefined;
  let generation = 0;
  let busy = false;
  const panel = tag('details');
  panel.id = 'tree-source-panel';
  panel.append(tag('summary', 'Edit inherited source / saved trees'));
  const notice = tag('p');
  notice.id = 'tree-source-notice';
  notice.setAttribute('role', 'status');
  const saved = tag('select');
  saved.id = 'tree-saved-source';
  const controls = tag('fieldset');
  controls.hidden = true;
  const outcome = tag('select'),
    key = tag('select'),
    role = tag('select'),
    field = tag('select'),
    scope = tag('select');
  outcome.id = 'tree-source-outcome';
  key.id = 'tree-source-key';
  role.id = 'tree-source-role';
  field.id = 'tree-source-field';
  scope.id = 'tree-source-scope';
  options(role, ['attacker', 'defender']);
  options(field, SOURCE_FIELDS);
  options(scope, ['occurrence', 'shared']);
  scope.options[0].text = 'This outcome key only';
  scope.options[1].text = 'Shared embedded definition';
  const slider = tag('input');
  slider.type = 'range';
  slider.id = 'tree-source-value';
  const value = tag('output'),
    owner = tag('p');
  owner.id = 'tree-source-owner';
  value.id = 'tree-source-value-text';
  const impact = tag('div');
  impact.id = 'tree-source-impact';
  const library = tag('select');
  library.id = 'tree-source-library';

  function selection(): SourceSelection {
    const result = session?.current().move.results.find((r) => r.id === outcome.value);
    if (!result) throw Error('Choose a result.');
    return { outcome: result.id, key: key.value, role: role.value === 'defender' ? 'defender' : 'attacker' };
  }
  function selectedField() {
    const found = SOURCE_FIELDS.find((f) => f === field.value);
    if (!found) throw Error('Choose a field.');
    return found;
  }
  function discard() {
    proposal = undefined;
    impact.replaceChildren();
    apply.disabled = true;
  }
  function selectValue() {
    discard();
    if (!session) return;
    try {
      const chosen = sourceField(session.current(), selection(), selectedField());
      owner.textContent =
        'Inherited field owner: ' + chosen.owner + (chosen.shared ? ' (embedded)' : ' (read-only library)');
      scope.options[1].disabled = !chosen.shared;
      if (!chosen.shared) scope.value = 'occurrence';
      const angular = !field.value.startsWith('hips.');
      slider.min = String(Math.min(chosen.value, Math.max(angular ? -1080 : -8, chosen.value - (angular ? 45 : 0.5))));
      slider.max = String(Math.max(chosen.value, Math.min(angular ? 1080 : 8, chosen.value + (angular ? 45 : 0.5))));
      // Use arbitrary decimal steps to retain the exact authored value.
      slider.step = 'any';
      slider.value = String(chosen.value);
      value.textContent = chosen.value.toFixed(3);
    } catch (e) {
      owner.textContent = String(e);
    }
  }
  function keys() {
    const r = session?.current().move.results.find((r) => r.id === outcome.value);
    options(key, r?.poses.map((p) => p.id) ?? [], key.value);
    selectValue();
  }
  function refresh() {
    if (!session) return;
    const view = session.current();
    controls.hidden = false;
    options(
      outcome,
      view.move.results.map((r) => r.id),
      outcome.value
    );
    options(
      library,
      view.bundle.libraries.map((_, i) => String(i))
    );
    for (const option of library.options) option.text = 'Library ' + (Number(option.value) + 1);
    undo.disabled = !session.canReset();
    keys();
  }
  function adopt(bundle: SourceBundle, revision: number | null) {
    session = treeSourceSession(bundle, revision);
    scope.value = 'occurrence';
    refresh();
    onChange(session.current(), revision !== null);
    notice.textContent =
      revision === null
        ? 'Unsaved source snapshot. No flat game document was changed.'
        : 'Reopened saved source revision ' + revision;
  }
  async function list() {
    const ticket = generation;
    try {
      const ids = await store.ids();
      if (ticket === generation) options(saved, ids, saved.value);
    } catch (error) {
      if (ticket === generation) notice.textContent = String(error);
    }
  }
  const reopen = action(
    'Reopen saved tree',
    () =>
      void guard(async () => {
        if (session?.dirty() && !window.confirm('Discard unsaved source edits and reopen the selected saved tree?'))
          return;
        const row = await store.latest(saved.value);
        if (!row) throw Error('Select a saved source.');
        adopt(row.bundle, row.revision);
      })
  );
  const save = action(
    'Save source revision',
    () =>
      void guard(async () => {
        const current = session;
        if (!current) return;
        const revision = await store.save(current.current().bundle, current.revision());
        current.observe(revision);
        notice.textContent = 'Source revision ' + revision + ' saved (tree and libraries, not flat JSON).';
        await list();
        saved.value = current.current().bundle.tree.id;
      })
  );
  async function guard(run: () => Promise<void>) {
    // A pending persisted transaction may not be replaced by a different local load.
    if (busy) return;
    busy = true;
    const lock = [...(panel.closest('dialog') ?? panel).querySelectorAll('button,input,select')].filter(
      (node) =>
        node instanceof HTMLButtonElement || node instanceof HTMLInputElement || node instanceof HTMLSelectElement
    );
    const disabled = lock.map((element) => element.disabled);
    lock.forEach((element) => (element.disabled = true));
    const ticket = generation;
    try {
      await run();
    } catch (e) {
      if (ticket === generation) notice.textContent = String(e);
    } finally {
      busy = false;
      lock.forEach((element, i) => (element.disabled = disabled[i]));
      if (ticket === generation) refresh();
    }
  }
  const propose = action('Preview source edit', () => {
    if (!session) return;
    discard();
    try {
      proposal = proposeSourceEdit(
        session.current(),
        selection(),
        selectedField(),
        slider.valueAsNumber,
        scope.value === 'shared' ? 'shared' : 'occurrence'
      );
      impact.append(tag('p', proposal.receipt.changed.length + ' resolved key(s) change:'));
      const list = tag('ul');
      for (const changed of proposal.receipt.changed.slice(0, 80))
        list.append(tag('li', changed.outcome + ' / ' + changed.key));
      if (proposal.receipt.changed.length > 80)
        list.append(tag('li', 'Additional consumers: ' + (proposal.receipt.changed.length - 80)));
      impact.append(list);
      apply.disabled = false;
    } catch (e) {
      impact.textContent = String(e);
    }
  });
  const apply = action('Apply previewed source edit', () => {
    if (!session || !proposal) return;
    try {
      onChange(session.apply(proposal));
      notice.textContent = 'Source changed. Save the source revision or export the tree explicitly.';
      refresh();
    } catch (e) {
      notice.textContent = String(e);
    }
  });
  const undo = action('Reset last source edit', () => {
    if (!session) return;
    try {
      onChange(session.reset());
      notice.textContent = 'Last source transaction undone; prior inheritance restored.';
      refresh();
    } catch (e) {
      notice.textContent = String(e);
    }
  });
  slider.addEventListener('input', () => {
    value.textContent = slider.valueAsNumber.toFixed(3);
    discard();
  });
  outcome.onchange = keys;
  for (const control of [key, role, field, scope]) control.onchange = selectValue;
  controls.append(
    tag('legend', 'Author source, not a flat pose copy'),
    label('Outcome', outcome),
    label('Key', key),
    label('Actor', role),
    label('Field', field),
    owner,
    label('Scope', scope),
    label('Field value', slider),
    value,
    propose,
    impact,
    apply,
    undo,
    save,
    action('Export tree JSON', () => {
      const bundle = session?.current().bundle;
      if (bundle) download(bundle.tree, bundle.tree.id + '.tree.json');
    }),
    label('Source library', library),
    action('Export selected library JSON', () => {
      const bundle = session?.current().bundle;
      const lib = bundle?.libraries[Number(library.value)];
      if (bundle && lib) download(lib, bundle.tree.id + '.library-' + library.value + '.json');
    })
  );
  panel.append(label('Saved source ID', saved), reopen, notice, controls);
  panel.addEventListener('toggle', () => {
    if (panel.open) void list();
  });
  return {
    panel,
    busy: () => busy,
    dirty: () => session?.dirty() ?? false,
    load(bundle: SourceBundle) {
      ++generation;
      adopt(bundle, null);
    },
    clear() {
      ++generation;
      session = undefined;
      controls.hidden = true;
      notice.textContent = '';
      discard();
    },
  };
}
