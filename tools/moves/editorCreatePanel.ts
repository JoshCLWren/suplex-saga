import { action, choice, input, label, options, rulesForm, tag } from './editorRulesForm';
import { libraryPicker } from './editorPoseLibrary';
import { startHitPanel } from './editorStartHit';
import type { MoveSource } from './editorMoveSource';
import { CATEGORIES, IMPACT_SOUNDS, STANCES, type Move } from '../../src/data/moveFile/move';
import {
  assembleDraft,
  copyDraft,
  hitOf,
  rowsOf,
  seedOutcome,
  joinedId,
  type Identity,
  type MomentChoice,
  type Piece,
} from './editorCreate';

/** Mounted once, outside the stage. Reloading or closing the dialog does not change the edited move. */
export function authorPanel(
  current: () => Move | undefined,
  open: (m: Move) => void,
  report: (s: string) => void,
  source: MoveSource
) {
  const nav = document.getElementById('export')?.parentElement;
  if (!nav) throw new Error('Missing editor navigation');
  const dialog = tag('dialog');
  dialog.setAttribute('aria-label', 'New move studio');
  dialog.style.cssText =
    'max-width:min(50rem,92vw);max-height:84dvh;overflow:auto;background:#162330;color:white;padding:1rem;';
  document.body.append(dialog);
  const notice = tag('p');
  notice.setAttribute('role', 'status');
  const tell = (e: unknown) => {
    notice.textContent = e instanceof Error ? e.message : String(e);
  };
  const guard = (f: () => void | Promise<void>) => () => {
    try {
      void Promise.resolve(f()).catch(tell);
    } catch (e) {
      tell(e);
    }
  };
  const name = input(''),
    id = input(''),
    category = choice(CATEGORIES),
    form = rulesForm(),
    similar = tag('select'),
    catalog = tag('select');
  const mode = choice(['Copy a move', 'Join pieces', 'Pose library']);
  const from = tag('select'),
    to = tag('select'),
    join = input('0.25', 'number');
  join.min = '.01';
  join.step = '.05';
  const pieces: Piece[] = [];
  const list = tag('ol'),
    parts = tag('fieldset'),
    impact = tag('select'),
    held = tag('select');
  const aEnd = choice(STANCES),
    dEnd = choice(STANCES),
    sound = choice(IMPACT_SOUNDS);
  async function load(key: string) {
    if (key === '@current') {
      const doc = current();
      if (doc) return doc;
    }
    return source(key);
  }
  const existing = () =>
    Array.from(document.querySelectorAll<HTMLSelectElement>('select#move')).flatMap((s) =>
      Array.from(s.options, (o) => o.value)
    );
  let sourceEpoch = 0,
    rulesEpoch = 0;
  async function sourceKeys() {
    const n = ++sourceEpoch;
    const source = await load(catalog.value);
    if (n !== sourceEpoch) return;
    const keys = source.results.find((r) => r.id === 'hit')?.poses.map((k) => k.id) ?? [];
    options(from, keys);
    options(to, keys, keys.at(-1));
  }
  async function similarRules() {
    const n = ++rulesEpoch;
    const src = await load(similar.value);
    if (n !== rulesEpoch) return;
    category.el.value = src.category;
    form.set(src.rules);
  }
  catalog.onchange = guard(sourceKeys);
  similar.onchange = guard(similarRules);
  function refresh() {
    const choices = pieces.flatMap((p, i) => rowsOf(p).map((k) => joinedId(i, k.id)));
    const oldImpact = impact.value,
      oldHeld = held.value;
    const inherited = pieces.flatMap((p, i) => {
      const key = hitOf(p.source).impact?.pose;
      return key && rowsOf(p).some((k) => k.id === key) ? [joinedId(i, key)] : [];
    });
    options(impact, choices, choices.includes(oldImpact) ? oldImpact : (inherited.at(-1) ?? choices.at(-1)));
    options(held, ['none', ...choices.slice(0, -1)], oldHeld);
    list.replaceChildren(
      ...pieces.map((p, i) => {
        const li = tag('li', p.source.name + ' · ' + p.from + ' → ' + p.to + ' ');
        li.append(
          action('Remove', () => {
            pieces.splice(i, 1);
            refresh();
          })
        );
        return li;
      })
    );
  }
  const pieceControls = tag('div'),
    add = action(
      'Add to sequence',
      guard(async () => {
        const source = await load(catalog.value),
          last = mode.value() === 'Pose library' ? from.value : to.value;
        const piece = { source, from: from.value, to: last };
        rowsOf(piece);
        pieces.push(piece);
        refresh();
        const h = hitOf(source);
        if (last === h.poses.at(-1)?.id) {
          aEnd.el.value = h.attackerEnds;
          dEnd.el.value = h.defenderEnds;
        }
      })
    );
  const library = libraryPicker(
    () => (current() ? ['@current', ...existing()] : existing()),
    load,
    (p) => {
      pieces.push(p);
      refresh();
    },
    tell
  );
  pieceControls.append(label('First pose', from), label('Last pose', to), add);
  parts.append(
    tag('legend', 'Sequence'),
    pieceControls,
    library.panel,
    list,
    label('Blend between pieces (seconds)', join),
    label('Impact key', impact),
    label('Impact sound', sound.el),
    label('Hold at key', held),
    label('Attacker ends', aEnd.el),
    label('Defender ends', dEnd.el)
  );
  function modeChanged() {
    parts.hidden = mode.value() === 'Copy a move';
    pieceControls.hidden = mode.value() === 'Pose library';
    library.panel.hidden = mode.value() !== 'Pose library';
    if (!library.panel.hidden) void library.index().catch(tell);
  }
  mode.el.onchange = modeChanged;
  const resolve = (key: string): MomentChoice => {
    for (const [i, p] of pieces.entries())
      for (const k of rowsOf(p)) if (joinedId(i, k.id) === key) return { piece: i, pose: k.id };
    throw new Error('Pick an impact key from the assembled poses.');
  };
  const build = action(
    'Create draft',
    guard(async () => {
      const source = await load(catalog.value),
        base = await load(similar.value);
      const identity: Identity = {
        id: id.value.trim(),
        name: name.value.trim(),
        category: category.value(),
        rules: form.read(base.rules),
      };
      if (existing().includes(identity.id) || current()?.id === identity.id)
        throw new Error('That move ID is already in use. Choose a new ID.');
      const move =
        mode.value() === 'Copy a move'
          ? copyDraft(source, identity)
          : assembleDraft(identity, {
              pieces,
              joinSeconds: join.valueAsNumber,
              impact: resolve(impact.value),
              sound: sound.value(),
              held: held.value === 'none' ? null : resolve(held.value),
              attackerEnds: aEnd.value(),
              defenderEnds: dEnd.value(),
            });
      open(move);
      dialog.close();
      report(move.name + ' · new draft, ready to edit');
    })
  );
  const heading = tag('h2', 'Create a move'),
    close = action('Close', () => dialog.close());
  dialog.append(
    heading,
    label('Start with', mode.el),
    label('Source move', catalog),
    label('New move ID', id),
    label('Display name', name),
    label('Use rules from', similar),
    label('Category', category.el),
    form.group,
    parts,
    notice,
    build,
    close
  );
  const show = guard(async () => {
    notice.textContent = '';
    dialog.showModal();
    pieces.length = 0;
    refresh();
    mode.el.value = 'Copy a move';
    modeChanged();
    const live = current(),
      items = live ? ['@current', ...existing()] : existing();
    options(catalog, items);
    options(similar, items);
    for (const select of [catalog, similar])
      if (select.options[0]?.value === '@current') select.options[0].text = 'Current edits: ' + live?.name;
    id.value = live ? live.id + '_copy' : '';
    name.value = live ? live.name + ' copy' : '';
    await Promise.all([sourceKeys(), similarRules()]);
  });
  nav.append(action('New move', show));
  startHitPanel(nav, current, open, report, source);
  const extra = document.getElementById('author-extra') ?? nav;
  for (const outcome of ['miss', 'blocked'] as const)
    extra.append(
      action('Draft ' + outcome, () => {
        try {
          const doc = current();
          if (!doc) return;
          const move = seedOutcome(doc, outcome);
          open(move);
          const select = document.getElementById('outcome');
          if (select instanceof HTMLSelectElement) {
            select.value = outcome;
            select.dispatchEvent(new Event('change'));
          }
          report('Draft ' + outcome + ' from the hit’s opening pose. Adjust the reaction before marking ready.');
        } catch (e) {
          report(String(e));
        }
      })
    );
}
