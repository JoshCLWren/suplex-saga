import { treeSourcePanel } from './editorTreeSourcePanel';
import { sourceBundle } from './editorTreeSourceStore';
import type { Move } from '../../src/data/moveFile/move';
import { action, label, tag } from './editorRulesForm';
import { StaleVersionError } from './editorVersionStore';
import { inspectMoveTree, treeDraft, type TreePreview } from './editorTreePreview';

const MAX_INPUT_BYTES = 8 * 1024 * 1024;
const MAX_LIBRARIES = 16;

async function readJson(file: File): Promise<unknown> {
  try {
    return JSON.parse(await file.text());
  } catch (error) {
    throw new Error(`${file.name}: ${error instanceof Error ? error.message : String(error)}`);
  }
}

function filePicker(multiple = false): HTMLInputElement {
  const field = tag('input');
  field.type = 'file';
  field.accept = '.json,application/json';
  field.multiple = multiple;
  return field;
}

function rows(title: string, entries: readonly string[]): HTMLDetailsElement {
  const detail = tag('details');
  detail.append(tag('summary', title));
  const list = tag('ul');
  for (const entry of entries.slice(0, 80)) list.append(tag('li', entry));
  if (entries.length > 80) list.append(tag('li', `${entries.length - 80} more rows not shown`));
  detail.append(list);
  return detail;
}

export function moveTreePanel(
  host: HTMLElement,
  current: () => Move | undefined,
  open: (move: Move) => Promise<void>,
  report: (message: string) => void
) {
  const dialog = tag('dialog');
  dialog.className = 'move-tree-dialog';
  dialog.setAttribute('aria-labelledby', 'tree-heading');
  const title = tag('h2', 'Inspect a move tree');
  title.id = 'tree-heading';
  const bar = tag('header');
  bar.append(
    title,
    action('Close', () => {
      if (allowDiscard()) dialog.close();
    })
  );
  const tree = filePicker();
  tree.id = 'tree-source-file';
  const libraries = filePicker(true);
  libraries.id = 'tree-library-files';
  const status = tag('p');
  status.id = 'tree-status';
  status.setAttribute('role', 'status');
  const output = tag('div');
  output.id = 'tree-output';
  const id = tag('input');
  id.id = 'tree-draft-id';
  id.autocomplete = 'off';
  id.autocapitalize = 'none';
  id.spellcheck = false;
  const edit = tag('fieldset');
  const errorList = tag('ul');
  errorList.id = 'tree-problems';
  let epoch = 0;
  let preview: TreePreview | undefined;
  let creating = false;
  let validating = false;
  let sourceLabels: readonly string[] = [];
  const sourceEditor = treeSourcePanel((view, reopened) => {
    ++epoch;
    if (reopened) {
      sourceLabels = [];
      tree.value = '';
      libraries.value = '';
    }
    const checked = inspectMoveTree(view.bundle.tree, view.bundle.libraries);
    if (!checked.ok) throw Error(checked.problems.join('; '));
    display(checked.preview);
  });
  function allowDiscard() {
    return (
      !sourceEditor.busy() &&
      (!sourceEditor.dirty() ||
        window.confirm('Discard unsaved source edits? Save the source revision first to preserve them.'))
    );
  }
  dialog.addEventListener('cancel', (event) => {
    if (creating || validating || !allowDiscard()) event.preventDefault();
  });
  const openCopy = action('Open editable draft', () => void create());
  async function create() {
    if (!preview || creating || validating || sourceEditor.busy()) return;
    if (
      sourceEditor.dirty() &&
      !window.confirm(
        'Open a detached draft and discard unsaved source edits? Save the source separately to retain inheritance.'
      )
    )
      return;
    const select = document.getElementById('move');
    const present = select instanceof HTMLSelectElement ? [...select.options].map((o) => o.value) : [];
    const active = current()?.id;
    const result = treeDraft(preview, id.value.trim(), active ? [...present, active] : present);
    if (!result.ok) {
      problems(result.problems);
      return;
    }
    creating = true;
    const controls = [...dialog.querySelectorAll('button, input')].filter(
      (node) => node instanceof HTMLButtonElement || node instanceof HTMLInputElement
    );
    const disabled = controls.map((control) => control.disabled);
    for (const control of controls) control.disabled = true;
    try {
      await open(result.move);
      dialog.close();
      report(`${result.move.name} · editable resolved draft; tree and libraries are unchanged.`);
    } catch (error) {
      problems([
        error instanceof StaleVersionError
          ? 'That move ID was saved in another tab. Choose a new ID; no draft was opened.'
          : String(error),
      ]);
    } finally {
      creating = false;
      controls.forEach((control, i) => (control.disabled = disabled[i]));
    }
  }
  edit.append(
    tag('legend', 'Make an editable copy'),
    tag('p', 'Tree and library files stay unchanged. Saving or exporting here uses ordinary move JSON.'),
    label('New move ID', id),
    openCopy
  );
  function problems(messages: readonly string[]) {
    errorList.replaceChildren(...messages.slice(0, 30).map((s) => tag('li', s)));
    if (messages.length > 30) errorList.append(tag('li', `${messages.length - 30} more checks failed.`));
  }
  function clear(message = '') {
    ++epoch;
    sourceEditor.clear();
    sourceLabels = [];
    preview = undefined;
    output.replaceChildren();
    edit.hidden = true;
    problems([]);
    status.textContent = message;
  }
  async function validate() {
    if (validating || !allowDiscard()) return;
    clear('Checking tree structure and resolved move…');
    const ticket = epoch;
    const source = tree.files?.[0];
    const chosenLibraries = [...(libraries.files ?? [])];
    if (!source) {
      status.textContent = 'Choose a move-tree JSON file first.';
      return;
    }
    if (
      chosenLibraries.length > MAX_LIBRARIES ||
      [source, ...chosenLibraries].reduce((bytes, file) => bytes + file.size, 0) > MAX_INPUT_BYTES
    ) {
      status.textContent = 'Choose at most 16 libraries and no more than 8 MiB of JSON in total.';
      return;
    }
    validating = true;
    sourceEditor.panel.inert = true;
    bar.inert = true;
    validateButton.disabled = true;
    tree.disabled = libraries.disabled = true;
    try {
      const [parsed, ...parsedLibraries] = await Promise.all([source, ...chosenLibraries].map(readJson));
      if (ticket !== epoch || sourceEditor.busy() || sourceEditor.dirty()) return;
      const checked = inspectMoveTree(parsed, parsedLibraries);
      if (!checked.ok) {
        status.textContent = 'Tree did not resolve. No editor changes made.';
        problems(checked.problems);
        return;
      }
      const bundle = sourceBundle({ tree: parsed, libraries: parsedLibraries });
      if (!bundle) throw Error('Validated tree has no editable source.');
      sourceLabels = [source.name, ...chosenLibraries.map((file) => file.name)];
      sourceEditor.load(bundle);
    } catch (error) {
      if (ticket !== epoch) return;
      status.textContent = 'Could not read the source files. No editor changes made.';
      problems([error instanceof Error ? error.message : String(error)]);
    } finally {
      validating = false;
      sourceEditor.panel.inert = false;
      bar.inert = false;
      validateButton.disabled = false;
      tree.disabled = libraries.disabled = false;
    }
  }
  function display(next: TreePreview) {
    preview = next;
    problems([]);
    const { move, branches, libraries: definitions } = preview;
    status.textContent = move.name + ': structure and resolved move rules passed. Physical fit not checked.';
    output.replaceChildren(
      ...definitions.map((d, i) =>
        rows(d.label + ': ' + (sourceLabels[i] ?? 'Saved source') + ' (' + d.entries.length + ')', d.entries)
      ),
      ...branches.map((b) =>
        rows(b.outcome + ': ' + b.resolved.length + ' resolved keys', [
          ...b.source.map((line) => 'Source · ' + line),
          ...b.resolved.map((r) => 'Resolved · ' + r.key + ' @ ' + r.seconds + 's'),
        ])
      )
    );
    id.value = move.id + '_tree';
    edit.hidden = false;
  }
  const validateButton = action('Validate tree', () => void validate());
  validateButton.id = 'tree-validate';
  dialog.append(
    bar,
    tag('p', 'Check reusable poses and outcome branches before opening a resolved move.'),
    label('Move tree JSON', tree),
    label('Optional local library JSON files', libraries),
    validateButton,
    status,
    errorList,
    output,
    sourceEditor.panel,
    edit
  );
  for (const field of [tree, libraries])
    field.addEventListener('change', () => {
      if (!sourceEditor.dirty()) clear();
      else status.textContent = 'Source edits are unsaved. Save them before validating a different file.';
    });
  dialog.addEventListener('close', () => {
    tree.value = '';
    libraries.value = '';
    clear();
  });
  clear();
  document.body.append(dialog);
  const show = action('Move trees', () => dialog.showModal());
  show.id = 'move-trees';
  host.append(show);
}
