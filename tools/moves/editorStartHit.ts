import type { Move, Result } from '../../src/data/moveFile/move';
import { hitOf } from './editorCreate';
import { editableOrThrow } from './editorDraftRead';
import type { MoveSource } from './editorMoveSource';

export function needsHit(doc: Move | undefined): boolean {
  return doc?.status === 'draft' && !doc.results.some((r) => r.id === 'hit');
}

/** Copy one pose, not a move: rules and identity belong to the selected existing draft. */
export function startHit(target: Move, source: Move, key: string) {
  if (!needsHit(target)) throw Error('Only a Draft without a hit can start one; existing hits are never replaced.');
  const chosen = hitOf(source).poses.find((p) => p.id === key);
  if (!chosen) throw Error('Choose a source pose.');
  const next = structuredClone(target);
  const hit: Result = {
    id: 'hit',
    poses: [{ ...structuredClone(chosen), id: 'start', seconds: 0, ease: 'steady' }],
    impact: null,
    heldPose: null,
    // Required placeholders, not a claim about the new move's eventual ending.
    attackerEnds: target.category === 'diving' ? 'on_top_rope' : 'standing',
    defenderEnds: target.rules.foe[0] ?? 'standing',
    contacts: [],
    props: [],
  };
  next.results.push(hit);
  for (const override of source.sizeOverrides)
    if (override.result === 'hit' && override.pose === key)
      next.sizeOverrides.push({ ...structuredClone(override), pose: 'start' });
  // An unposed move is allowed to be incomplete in local history. Do not invent its impact
  // to get a green checker, or turn results/size overrides that are structurally invalid into edits.
  return editableOrThrow(next);
}

/** One source key, chosen explicitly. The source catalogue uses the same resolver as New move. */
export function startHitPanel(
  mount: HTMLElement,
  current: () => Move | undefined,
  open: (m: Move) => void,
  report: (s: string) => void,
  source: MoveSource
) {
  const dialog = document.createElement('dialog');
  dialog.setAttribute('aria-label', 'Start hit for existing move');
  dialog.style.cssText =
    'max-width:min(34rem,92vw);max-height:84dvh;overflow:auto;background:#162330;color:white;padding:1rem;';
  const title = document.createElement('h3');
  const help = document.createElement('p');
  help.textContent = 'Choose one pose to start editing. Your move keeps its own name and rules; no hit is invented.';
  const sources = document.createElement('select'),
    poses = document.createElement('select');
  function label(text: string, select: HTMLSelectElement) {
    const el = document.createElement('label');
    el.textContent = text + ' ';
    el.append(select);
    return el;
  }
  const notice = document.createElement('p');
  notice.setAttribute('role', 'status');
  const action = (text: string, run: () => void) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = text;
    button.onclick = run;
    return button;
  };
  let target: Move | undefined,
    loaded: Move | undefined,
    ticket = 0;
  const start = action('Use starting pose', () => {
    try {
      if (!target || target !== current() || !loaded) throw Error('The selected move changed; try again.');
      const seeded = startHit(target, loaded, poses.value);
      open(seeded.move);
      const outcome = document.getElementById('outcome');
      if (outcome instanceof HTMLSelectElement) {
        outcome.value = 'hit';
        outcome.dispatchEvent(new Event('change'));
      }
      dialog.close();
      report('Started hit with one pose. Add steps, set impact and edit endings. ' + seeded.warnings.join('; '));
    } catch (e) {
      notice.textContent = String(e);
    }
  });
  async function load() {
    const request = ++ticket;
    loaded = undefined;
    start.disabled = true;
    poses.replaceChildren();
    if (!sources.value) {
      notice.textContent = 'Choose a source move with a posed hit.';
      return;
    }
    notice.textContent = 'Loading source poses…';
    try {
      const move = await source(sources.value);
      if (request !== ticket || !dialog.open) return;
      const hit = hitOf(move);
      for (const pose of hit.poses) poses.add(new Option(pose.id + ' (' + pose.seconds + 's)', pose.id));
      loaded = move;
      start.disabled = false;
      notice.textContent = 'Only the selected pose and its size corrections will be copied.';
    } catch (e) {
      if (request === ticket && dialog.open) notice.textContent = String(e);
    }
  }
  sources.onchange = () => void load();
  dialog.onclose = () => {
    ticket++;
    target = undefined;
    loaded = undefined;
  };
  dialog.append(
    title,
    help,
    label('Source move', sources),
    label('Source pose', poses),
    notice,
    start,
    action('Cancel', () => dialog.close())
  );
  document.body.append(dialog);
  const launch = action('Start hit', () => {
    const doc = current();
    if (!doc || !needsHit(doc)) {
      report('Choose an existing Draft without a hit.');
      return;
    }
    target = doc;
    title.textContent = 'Start hit: ' + doc.name;
    const picker = document.getElementById('move');
    sources.replaceChildren();
    if (picker instanceof HTMLSelectElement)
      for (const option of picker.options)
        if (option.value !== doc.id) sources.add(new Option(option.text, option.value));
    const preferred = doc.category === 'diving' ? 'top_rope_splash' : 'snap_suplex';
    if (Array.from(sources.options).some((o) => o.value === preferred)) sources.value = preferred;
    dialog.showModal();
    void load();
  });
  launch.id = 'start-hit';
  launch.hidden = true;
  mount.append(launch);
}
