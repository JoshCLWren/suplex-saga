import { BODY_POINTS, RING_PARTS, ROLES } from '../../src/data/moveFile/body';
import type { Move, Result } from '../../src/data/moveFile/move';
import { CONTACT_HOLDS, deleteContact, newContact, saveContact, type Contact } from './editorContacts';

interface Actions {
  current(): Move | undefined;
  outcome(): string;
  key(): string;
  commit(next: Move): void;
  report(text: string): void;
}

function labelled(label: string, input: HTMLElement) {
  const l = document.createElement('label');
  input.setAttribute('aria-label', label);
  l.append(label, ' ', input);
  return l;
}
function options(select: HTMLSelectElement, values: readonly string[]) {
  select.replaceChildren(...values.map((v) => new Option(v.replaceAll('_', ' '), v)));
}
function select(values: readonly string[]) {
  const s = document.createElement('select');
  options(s, values);
  return s;
}
function choice<T extends string>(s: HTMLSelectElement, values: readonly T[]): T {
  const value = values.find((v) => v === s.value);
  if (value === undefined) throw Error('Choose a value for ' + s.labels?.[0]?.textContent);
  return value;
}
function button(text: string, type: 'button' | 'submit' = 'button') {
  const b = document.createElement('button');
  b.type = type;
  b.textContent = text;
  return b;
}
function numeric() {
  const input = document.createElement('input');
  input.type = 'number';
  input.min = '-8';
  input.max = '8';
  input.step = 'any';
  input.value = '0';
  input.required = true;
  return input;
}
const KINDS: readonly Contact['against']['kind'][] = ['mat', 'body', 'ring'];
const snapshot = (doc: Move | undefined, r: Result | undefined) =>
  JSON.stringify([doc?.id, r?.id, r?.poses.map((p) => [p.id, p.seconds]), r?.contacts]);

/** Advanced contact rule authoring only. These spans describe touches, not new limb geometry. */
export function contactPanel(mount: HTMLElement, a: Actions) {
  const disclosure = document.createElement('details');
  disclosure.id = 'contact-spans';
  const summary = document.createElement('summary');
  summary.textContent = 'Contact spans';
  const hint = document.createElement('p');
  hint.textContent = 'Additional touch, grip and support rules. These do not move a limb; pose its targets separately.';
  const form = document.createElement('form');
  const fieldset = document.createElement('fieldset');
  fieldset.style.minWidth = '0';
  const row = document.createElement('nav');
  const pick = select([]);
  const id = document.createElement('input');
  id.type = 'text';
  id.required = true;
  id.pattern = '[a-z][a-z0-9_]*';
  id.style.width = '10rem';
  const who = select(ROLES),
    part = select(BODY_POINTS),
    hold = select(CONTACT_HOLDS);
  const from = select([]),
    to = select([]),
    against = select(KINDS);
  const other = select(ROLES),
    bodyPart = select(BODY_POINTS),
    ringPart = select(RING_PARTS);
  const forward = numeric(),
    up = numeric(),
    right = numeric();
  const otherLabel = labelled('Touched wrestler', other),
    bodyLabel = labelled('Touched body part', bodyPart),
    ringLabel = labelled('Touched ring part', ringPart);
  const offsetRow = document.createElement('nav');
  offsetRow.append(
    labelled('Offset forward m', forward),
    labelled('Offset up m', up),
    labelled('Offset right m', right)
  );
  const apply = button('Add contact', 'submit'),
    remove = button('Delete contact'),
    reset = button('Reset contact form');
  const status = document.createElement('output');
  status.setAttribute('role', 'status');
  status.setAttribute('aria-label', 'Contact status');
  row.append(
    labelled('Contact span', pick),
    labelled('Contact ID', id),
    labelled('Contact type', hold),
    labelled('Contact actor', who),
    labelled('Contact body part', part),
    labelled('From pose', from),
    labelled('To pose', to),
    labelled('Against', against),
    otherLabel,
    bodyLabel,
    ringLabel
  );
  fieldset.append(row, offsetRow, apply, remove, reset, status);
  form.append(fieldset);
  disclosure.append(summary, hint, form);
  mount.append(disclosure);
  let signature = '';
  let scope = '';
  let selected = '';
  let original: Contact | undefined;
  let dirty = false,
    conflict = false;
  function clean(value: Contact | undefined) {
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
  function targetFields() {
    const body = against.value === 'body',
      ring = against.value === 'ring';
    for (const l of [otherLabel, bodyLabel]) l.style.display = body ? '' : 'none';
    ringLabel.style.display = ring ? '' : 'none';
    offsetRow.style.display = body || ring ? '' : 'none';
    for (const n of [forward, up, right]) n.disabled = !(body || ring);
  }
  function fill(r: Result) {
    const c = selected === '' ? newContact(r, a.key()) : r.contacts[Number(selected)];
    if (!c) return;
    clean(selected === '' ? undefined : c);
    id.value = c.id;
    hold.value = c.hold;
    who.value = c.who;
    part.value = c.part;
    from.value = c.fromPose;
    to.value = c.toPose;
    against.value = c.against.kind;
    if (c.against.kind === 'body') {
      other.value = c.against.who;
      bodyPart.value = c.against.part;
    }
    if (c.against.kind === 'ring') ringPart.value = c.against.part;
    const offset = c.against.kind === 'mat' ? { forward: 0, up: 0, right: 0 } : c.against.offset;
    forward.value = String(offset.forward);
    up.value = String(offset.up);
    right.value = String(offset.right);
    apply.textContent = selected === '' ? 'Add contact' : 'Save contact';
    remove.disabled = selected === '';
    targetFields();
  }
  function refresh() {
    const { doc, r } = current();
    const next = snapshot(doc, r);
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
      const at = r.contacts.findIndex((value) => value.id === original?.id);
      selected = at < 0 ? '' : String(at);
      conflict = preserve && (at < 0 || JSON.stringify(r.contacts[at]) !== JSON.stringify(original));
    }
    status.textContent = '';
    fieldset.disabled = !r?.poses.length;
    summary.textContent = 'Contact spans (' + (r?.contacts.length ?? 0) + ')';
    if (!doc || !r?.poses.length) {
      pick.replaceChildren();
      if (discarded) tell('Unsaved contact fields discarded when changing move or outcome.');
      return;
    }
    pick.replaceChildren(new Option('New contact', ''), ...r.contacts.map((v, i) => new Option(v.id, String(i))));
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
      targetFields();
      if (conflict)
        tell('Saved contact changed. Unsaved fields retained; reset the form before editing the saved span.');
      else tell('Unsaved contact fields retained.');
    } else {
      fill(r);
      if (discarded) tell('Unsaved contact fields discarded when changing move or outcome.');
    }
  }
  function fresh() {
    const { doc, r } = current();
    if (!doc || !r?.poses.length) throw Error('Choose an outcome with named poses first.');
    if (signature !== snapshot(doc, r)) {
      refresh();
      throw Error('Contacts changed. Select the contact again.');
    }
    if (conflict) throw Error('Saved contact changed. Reset the form before saving or deleting.');
    return { doc, r };
  }
  function target(): Contact['against'] {
    const kind = choice(against, KINDS);
    if (kind === 'mat') return { kind };
    const offset = { forward: forward.valueAsNumber, up: up.valueAsNumber, right: right.valueAsNumber };
    return kind === 'body'
      ? { kind, who: choice(other, ROLES), part: choice(bodyPart, BODY_POINTS), offset }
      : { kind, part: choice(ringPart, RING_PARTS), offset };
  }
  const markDirty = (event: Event) => {
    if (event.target !== pick) changed();
  };
  form.addEventListener('input', markDirty);
  form.addEventListener('change', markDirty);
  reset.onclick = () => {
    const { doc, r } = current();
    if (doc && r) fill(r);
    status.textContent = 'Form reset.';
  };
  pick.onchange = () => {
    if (dirty && !window.confirm('Discard unsaved contact fields?')) {
      pick.value = selected;
      return;
    }
    selected = pick.value;
    const { r } = current();
    if (r) fill(r);
    status.textContent = '';
  };
  against.onchange = targetFields;
  form.onsubmit = (e) => {
    e.preventDefault();
    try {
      const { doc, r } = fresh();
      const c: Contact = {
        id: id.value,
        hold: choice(hold, CONTACT_HOLDS),
        who: choice(who, ROLES),
        part: choice(part, BODY_POINTS),
        against: target(),
        fromPose: from.value,
        toPose: to.value,
      };
      const index = selected === '' ? undefined : Number(selected);
      const next = saveContact(doc, r.id, index, c);
      selected = String(index ?? r.contacts.length);
      clean(c);
      a.commit(next);
      refresh();
      tell(next === doc ? 'No contact changes.' : 'Saved contact ' + c.id + '.');
    } catch (e) {
      tell(String(e));
    }
  };
  remove.onclick = () => {
    try {
      const { doc, r } = fresh();
      if (selected === '') return;
      const index = Number(selected),
        deleted = r.contacts[index]?.id;
      const next = deleteContact(doc, r.id, index);
      selected = '';
      clean(undefined);
      a.commit(next);
      refresh();
      tell('Deleted contact ' + deleted + '. Undo restores it.');
    } catch (e) {
      tell(String(e));
    }
  };
  disclosure.addEventListener('toggle', () => {
    if (disclosure.open) refresh();
  });
  return refresh;
}
