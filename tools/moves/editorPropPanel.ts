import { ROLES } from '../../src/data/moveFile/body';
import type { Move, Result } from '../../src/data/moveFile/move';
import {
  deleteProp,
  newProp,
  PROP_HANDS,
  propItems,
  propPoseIds,
  saveProp,
  type Prop,
  type PropAngle,
} from './editorProps';

interface Actions {
  current(): Move | undefined;
  outcome(): string;
  key(): string;
  commit(next: Move): void;
  report(text: string): void;
}
function label(name: string, input: HTMLElement) {
  const el = document.createElement('label');
  input.setAttribute('aria-label', name);
  el.append(name, ' ', input);
  return el;
}
function select(values: readonly string[] = []) {
  const el = document.createElement('select');
  el.replaceChildren(...values.map((v) => new Option(v.replaceAll('_', ' '), v)));
  return el;
}
function chosen<T extends string>(el: HTMLSelectElement, values: readonly T[]): T {
  const value = values.find((v) => v === el.value);
  if (value === undefined) throw Error('Choose ' + el.getAttribute('aria-label') + '.');
  return value;
}
function button(text: string, type: 'button' | 'submit' = 'button') {
  const b = document.createElement('button');
  b.type = type;
  b.textContent = text;
  return b;
}
function number(value: number) {
  const field = document.createElement('input');
  field.type = 'number';
  field.min = '-8';
  field.max = '8';
  field.step = 'any';
  field.required = true;
  field.value = String(value);
  return field;
}
interface AngleRow {
  key: string;
  forward: HTMLInputElement;
  up: HTMLInputElement;
  right: HTMLInputElement;
  row: HTMLElement;
}
const snapshot = (doc: Move | undefined, r: Result | undefined) =>
  JSON.stringify([doc?.id, r?.id, r?.poses.map((p) => [p.id, p.seconds]), r?.props]);

/** Prop spans and orientations are authored separately from body targets and contact constraints. */
export function propPanel(mount: HTMLElement, a: Actions) {
  const details = document.createElement('details');
  details.id = 'prop-spans';
  const summary = document.createElement('summary');
  summary.textContent = 'Held prop spans';
  const hint = document.createElement('p');
  hint.textContent =
    'Choose an existing held item, its holder, hand and inclusive pose range. Unknown art is a generic marker. Saving the prop does not move the hands.';
  const form = document.createElement('form'),
    field = document.createElement('fieldset');
  field.style.minWidth = '0';
  const row = document.createElement('nav'),
    pick = select(),
    id = document.createElement('input');
  id.type = 'text';
  id.pattern = '[a-z][a-z0-9_]*';
  id.required = true;
  id.style.width = '10rem';
  const item = select(),
    who = select(ROLES),
    hand = select(PROP_HANDS),
    from = select(),
    to = select();
  row.append(
    label('Prop span', pick),
    label('Prop ID', id),
    label('Prop item', item),
    label('Prop holder', who),
    label('Prop hand', hand),
    label('Prop from pose', from),
    label('Prop to pose', to)
  );
  const angleHint = document.createElement('p');
  angleHint.textContent =
    'Optional orientation directions are relative to the holder’s chest: front, toward the head, right. With no angle, the prop points up. Save the whole span to apply angle edits.';
  const angles = document.createElement('div'),
    angleBar = document.createElement('nav'),
    angleKey = select(),
    addAngle = button('Add angle');
  angleBar.append(label('Angle at pose', angleKey), addAngle);
  const save = button('Add prop', 'submit'),
    remove = button('Delete prop'),
    reset = button('Reset prop form');
  const status = document.createElement('output');
  status.setAttribute('role', 'status');
  status.setAttribute('aria-label', 'Prop status');
  field.append(row, angleHint, angles, angleBar, save, remove, reset, status);
  form.append(field);
  details.append(summary, hint, form);
  mount.append(details);
  let rows: AngleRow[] = [];
  let signature = '',
    scope = '',
    selected = '';
  let original: Prop | undefined;
  let dirty = false,
    conflict = false;
  function clean(value: Prop | undefined) {
    original = value;
    dirty = false;
    conflict = false;
    reset.disabled = true;
  }
  function changed() {
    dirty = true;
    reset.disabled = false;
  }
  const current = () => {
    const doc = a.current(),
      r = doc?.results.find((r) => r.id === a.outcome());
    return { doc, r };
  };
  function tell(message: string) {
    status.textContent = message;
    a.report(message);
  }
  function angleChoices() {
    const { r } = current();
    const ids = r ? propPoseIds(r, from.value, to.value) : [];
    const available = ids.filter((id) => !rows.some((row) => row.key === id));
    angleKey.replaceChildren(...available.map((id) => new Option(id, id)));
    addAngle.disabled = !available.length;
    for (const entry of rows) {
      const outside = !ids.includes(entry.key);
      entry.row.setAttribute(
        'aria-label',
        entry.key + (outside ? ' (outside span; remove or change range)' : ' orientation')
      );
      entry.row.style.outline = outside ? '1px solid #ffbabe' : '';
    }
  }
  function addRow(angle: PropAngle) {
    const row = document.createElement('nav');
    const name = document.createElement('strong');
    name.textContent = angle.id;
    const forward = number(angle.points.forward),
      up = number(angle.points.up),
      right = number(angle.points.right);
    const remove = button('Remove angle ' + angle.id);
    const entry = { key: angle.id, forward, up, right, row };
    rows.push(entry);
    remove.onclick = () => {
      rows = rows.filter((r) => r !== entry);
      row.remove();
      changed();
      angleChoices();
    };
    row.append(
      name,
      label(angle.id + ' forward', forward),
      label(angle.id + ' up', up),
      label(angle.id + ' right', right),
      remove
    );
    angles.append(row);
  }
  function fill(doc: Move, r: Result) {
    const p = selected === '' ? newProp(r, a.key()) : r.props[Number(selected)];
    if (!p) return;
    clean(selected === '' ? undefined : p);
    id.value = p.id;
    item.replaceChildren(...propItems(doc).map((v) => new Option(v.name, v.id)));
    item.value = p.item;
    who.value = p.who;
    hand.value = p.hand;
    from.value = p.fromPose;
    to.value = p.toPose;
    angles.replaceChildren();
    rows = [];
    p.angles.forEach(addRow);
    angleChoices();
    save.textContent = selected === '' ? 'Add prop' : 'Save prop';
    remove.disabled = selected === '';
  }
  function refresh() {
    const { doc, r } = current(),
      next = snapshot(doc, r);
    if (signature === next) return;
    signature = next;
    const context = JSON.stringify([doc?.id, r?.id]);
    const switched = scope !== context;
    const discarded = switched && dirty;
    if (switched) {
      selected = '';
      scope = context;
      clean(undefined);
    }
    const preserve = dirty;
    const range = [from.value, to.value];
    if (original && r) {
      const at = r.props.findIndex((value) => value.id === original?.id);
      selected = at < 0 ? '' : String(at);
      conflict = preserve && (at < 0 || JSON.stringify(r.props[at]) !== JSON.stringify(original));
    }
    status.textContent = '';
    field.disabled = !r?.poses.length;
    summary.textContent = 'Held prop spans (' + (r?.props.length ?? 0) + ')';
    if (!doc || !r?.poses.length) {
      pick.replaceChildren();
      if (discarded) tell('Unsaved prop fields discarded when changing move or outcome.');
      return;
    }
    pick.replaceChildren(new Option('New prop', ''), ...r.props.map((v, i) => new Option(v.id, String(i))));
    pick.value = selected;
    for (const [i, control] of [from, to].entries()) {
      control.replaceChildren(...r.poses.map((p) => new Option(p.id + ' (' + p.seconds + 's)', p.id)));
      if (preserve) {
        const value = range[i];
        if (!r.poses.some((p) => p.id === value)) control.add(new Option(value + ' (missing; choose another)', value));
        control.value = value;
      }
    }
    if (preserve) {
      angleChoices();
      if (conflict) tell('Saved prop changed. Unsaved fields retained; reset the form before editing the saved span.');
      else tell('Unsaved prop fields retained.');
    } else {
      fill(doc, r);
      if (discarded) tell('Unsaved prop fields discarded when changing move or outcome.');
    }
  }
  function fresh() {
    const { doc, r } = current();
    if (!doc || !r?.poses.length) throw Error('Choose an outcome with named poses first.');
    if (signature !== snapshot(doc, r)) {
      refresh();
      throw Error('Props changed. Select the prop again.');
    }
    if (conflict) throw Error('Saved prop changed. Reset the form before saving or deleting.');
    return { doc, r };
  }
  const markDirty = (event: Event) => {
    if (event.target !== pick && event.target !== angleKey) changed();
  };
  form.addEventListener('input', markDirty);
  form.addEventListener('change', markDirty);
  reset.onclick = () => {
    const { doc, r } = current();
    if (doc && r) fill(doc, r);
    status.textContent = 'Form reset.';
  };
  pick.onchange = () => {
    if (dirty && !window.confirm('Discard unsaved prop fields?')) {
      pick.value = selected;
      return;
    }
    selected = pick.value;
    const { doc, r } = current();
    if (doc && r) fill(doc, r);
    status.textContent = '';
  };
  from.onchange = to.onchange = angleChoices;
  addAngle.onclick = () => {
    if (!angleKey.value) return;
    addRow({ id: angleKey.value, points: { forward: 0, up: 1, right: 0 } });
    changed();
    angleChoices();
  };
  form.onsubmit = (e) => {
    e.preventDefault();
    try {
      const { doc, r } = fresh();
      const prop: Prop = {
        id: id.value,
        item: item.value,
        who: chosen(who, ROLES),
        hand: chosen(hand, PROP_HANDS),
        fromPose: from.value,
        toPose: to.value,
        angles: rows.map((v) => ({
          id: v.key,
          points: { forward: v.forward.valueAsNumber, up: v.up.valueAsNumber, right: v.right.valueAsNumber },
        })),
      };
      const index = selected === '' ? undefined : Number(selected);
      const next = saveProp(doc, r.id, index, prop);
      selected = String(index ?? r.props.length);
      clean(prop);
      a.commit(next);
      refresh();
      tell(next === doc ? 'No prop changes.' : 'Saved prop ' + prop.id + '.');
    } catch (e) {
      tell(String(e));
    }
  };
  remove.onclick = () => {
    try {
      const { doc, r } = fresh();
      if (selected === '') return;
      const index = Number(selected),
        deleted = r.props[index]?.id;
      const next = deleteProp(doc, r.id, index);
      selected = '';
      clean(undefined);
      a.commit(next);
      refresh();
      tell('Deleted prop ' + deleted + '. Undo restores it.');
    } catch (e) {
      tell(String(e));
    }
  };
  details.addEventListener('toggle', () => {
    if (details.open) refresh();
  });
  return refresh;
}
