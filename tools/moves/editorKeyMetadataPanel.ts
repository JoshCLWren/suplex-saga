import type { Move } from '../../src/data/moveFile/move';
import { editKeyMetadata, keyEases } from './editorKeyMetadata';

interface Actions {
  current(): Move | undefined;
  selected(): { result: string; key: string };
  commit(next: Move): void;
  seek(id: string): void;
  stop(): void;
  report(text: string): void;
}

/** Edit one selected named key. Unrelated changes to the pose do not clear typed fields. */
export function keyMetadataPanel(mount: HTMLElement, a: Actions) {
  const details = document.createElement('details');
  const summary = document.createElement('summary');
  summary.textContent = 'Step name and easing';
  const name = document.createElement('input');
  name.type = 'text';
  name.setAttribute('aria-label', 'Step name');
  name.placeholder = 'lift_apex';
  name.pattern = '[a-z][a-z0-9_]*';
  const ease = document.createElement('select');
  ease.setAttribute('aria-label', 'Incoming easing');
  for (const value of keyEases) ease.add(new Option(value.replaceAll('_', ' '), value));
  const apply = document.createElement('button');
  apply.type = 'button';
  apply.textContent = 'Apply step metadata';
  const info = document.createElement('output');
  info.setAttribute('aria-live', 'polite');
  const field = (title: string, input: HTMLElement) => {
    const label = document.createElement('label');
    label.append(title + ' ', input);
    return label;
  };
  details.append(summary, field('Name', name), field('Incoming ease', ease), apply, info);
  mount.append(details);
  let signature = '';
  const context = () => {
    const doc = a.current(),
      { result, key } = a.selected();
    const poses = doc?.results.find((r) => r.id === result)?.poses;
    const p = poses?.find((p) => p.id === key);
    return doc && p ? { doc, result, key, p, first: poses?.[0] === p } : undefined;
  };
  const identity = (c: ReturnType<typeof context>) => (c ? JSON.stringify([c.doc.id, c.result, c.key, c.p.ease]) : '');
  function refresh() {
    const c = context(),
      next = identity(c);
    apply.disabled = name.disabled = !c;
    ease.disabled = !c || c.first;
    if (next === signature) return;
    signature = next;
    name.value = c?.key ?? '';
    ease.value = c?.p.ease ?? '';
    info.textContent = c?.first ? 'First step has no incoming motion.' : '';
  }
  apply.onclick = () => {
    const c = context();
    if (!c || identity(c) !== signature) {
      refresh();
      return;
    }
    try {
      const target = name.value;
      const next = editKeyMetadata(c.doc, c.result, c.key, target, c.first ? c.p.ease : ease.value);
      if (next === c.doc) {
        info.textContent = 'No change.';
        return;
      }
      a.stop();
      a.commit(next);
      a.seek(target);
      refresh();
      info.textContent = 'Step updated.';
      a.report('Step metadata updated.');
    } catch (e) {
      info.textContent = String(e);
      a.report(String(e));
    }
  };
  refresh();
  return refresh;
}
