import { IMPACT_SOUNDS, STANCES, type Move } from '../../src/data/moveFile/move';
import { editOutcome, heldLoopChoices, type OutcomeEdit } from './editorOutcome';

interface Actions {
  current(): Move | undefined;
  selected(): { result: string; key: string };
  commit(next: Move): void;
  report(message: string): void;
}

function select(label: string, mount: HTMLElement) {
  const wrapper = document.createElement('label');
  const input = document.createElement('select');
  input.setAttribute('aria-label', label);
  wrapper.append(label, ' ', input);
  mount.append(wrapper);
  return input;
}
function options(input: HTMLSelectElement, values: readonly string[], value: string, empty?: string) {
  input.replaceChildren(
    ...(empty === undefined ? [] : [new Option(empty, '')]),
    ...values.map((v) => new Option(v.replaceAll('_', ' '), v))
  );
  input.value = value;
}
function choose<T extends string>(values: readonly T[], value: string): T {
  const match = values.find((v) => v === value);
  if (match === undefined) throw Error('Choose a listed value.');
  return match;
}

/** One change is one immediate draft edit. This is metadata only, not pose adjustment. */
export function outcomePanel(mount: HTMLElement, a: Actions) {
  const details = document.createElement('details');
  details.id = 'outcome-metadata';
  const summary = document.createElement('summary');
  summary.textContent = 'Outcome metadata';
  const hint = document.createElement('p');
  hint.textContent =
    'Changes save as drafts. A held pose needs release steps; optional wrench start plays back and forward on a strain action, not while idle. End positions describe the result; pose both men separately.';
  const fields = document.createElement('fieldset');
  const row = document.createElement('nav');
  const held = select('Outcome held pose', row),
    loop = select('Wrench loop start', row),
    impact = select('Outcome impact pose', row),
    sound = select('Outcome impact sound', row),
    attacker = select('Outcome attacker ends', row),
    defender = select('Outcome defender ends', row);
  const status = document.createElement('output');
  status.setAttribute('aria-label', 'Outcome metadata status');
  status.setAttribute('role', 'status');
  fields.append(row, status);
  details.append(summary, hint, fields);
  mount.append(details);
  let signature = '';
  const current = () => {
    const doc = a.current(),
      r = doc?.results.find((v) => v.id === a.selected().result);
    return { doc, r };
  };
  function refresh(force = false) {
    const { doc, r } = current();
    const next = JSON.stringify([
      doc?.id,
      r?.id,
      r?.poses.map((p) => p.id),
      r?.heldPose,
      r?.heldLoopFrom,
      r?.impact,
      r?.attackerEnds,
      r?.defenderEnds,
    ]);
    if (!force && next === signature) return;
    signature = next;
    fields.disabled = !r;
    if (!r) return;
    const ids = r.poses.map((p) => p.id);
    options(held, ids, r.heldPose ?? '', 'Play straight through');
    const loops = doc ? heldLoopChoices(doc, r) : [];
    options(
      loop,
      r.heldLoopFrom && !loops.includes(r.heldLoopFrom) ? [...loops, r.heldLoopFrom] : loops,
      r.heldLoopFrom ?? '',
      'Static hold'
    );
    loop.disabled = !loops.length && !r.heldLoopFrom;
    options(impact, ids, r.impact?.pose ?? '', r.id === 'hit' ? 'Choose impact' : 'No impact');
    // A hit may be repaired from an incomplete draft, but a valid impact cannot be cleared.
    if (r.id === 'hit' && r.impact) impact.options[0].disabled = true;
    options(sound, IMPACT_SOUNDS, r.impact?.sound ?? '', r.impact ? undefined : 'No impact');
    sound.disabled = !r.impact;
    options(attacker, STANCES, r.attackerEnds);
    options(defender, STANCES, r.defenderEnds);
    status.textContent = '';
  }
  function change(build: () => OutcomeEdit) {
    try {
      const { doc, r } = current();
      if (!doc || !r) throw Error('Choose an outcome first.');
      const next = editOutcome(doc, r.id, build());
      a.commit(next);
      refresh(true);
      status.textContent = next === doc ? 'No metadata changes.' : 'Outcome metadata changed; see the save status.';
      if (next.category === 'hold' && r.id === 'hit' && next.results.find((v) => v.id === r.id)?.heldPose === null)
        status.textContent += ' A hold needs a held pose before Ready or export.';
    } catch (e) {
      refresh(true);
      status.textContent = String(e);
    }
    a.report(status.textContent ?? '');
  }
  held.onchange = () => change(() => ({ kind: 'held', pose: held.value || null }));
  loop.onchange = () => change(() => ({ kind: 'heldLoopFrom', pose: loop.value || null }));
  impact.onchange = () => change(() => ({ kind: 'impact', pose: impact.value || null }));
  sound.onchange = () => change(() => ({ kind: 'sound', sound: choose(IMPACT_SOUNDS, sound.value) }));
  attacker.onchange = () => change(() => ({ kind: 'end', who: 'attacker', stance: choose(STANCES, attacker.value) }));
  defender.onchange = () => change(() => ({ kind: 'end', who: 'defender', stance: choose(STANCES, defender.value) }));
  details.addEventListener('toggle', () => {
    if (details.open) refresh();
  });
  return () => refresh();
}
