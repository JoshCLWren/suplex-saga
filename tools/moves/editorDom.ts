import { retiredMove } from '../../src/data/moveFile/retired';
import type { MoveSource } from './editorMoveSource';
import { selectionGate } from './editorSelection';
import { lengthOf } from '../../src/data/moveFile/sample';
import type { Move, Result } from '../../src/data/moveFile/move';
import { registerBundled } from './editorBundledChoice';
import type { VersionStore } from './editorVersionStore';
import { needsHit } from './editorStartHit';
export function element<T extends HTMLElement>(id: string, kind: { new (): T }): T {
  const node = document.getElementById(id);
  if (!(node instanceof kind)) throw new Error('Missing ' + id);
  return node;
}
export const sel = (id: string) => element(id, HTMLSelectElement);
export const input = (id: string) => element(id, HTMLInputElement);
export const button = (id: string) => element(id, HTMLButtonElement);
export const stage = element('stage', HTMLDivElement);
export const status = element('status', HTMLParagraphElement);
export const handles = element('handles', HTMLDivElement);
export const report = (message: string) => (status.textContent = message);
export const addOption = (s: HTMLSelectElement, value: string, title = value) => s.add(new Option(title, value));

const selection = selectionGate();
let opened: string | undefined;
/** File and catalogue choices compete for the same open ticket. Until the file is
 * accepted, keep the picker on the document that is actually on screen. */
export function beginFileRead() {
  if (opened !== undefined) sel('move').value = opened;
  return selection.start();
}
function updateMovePickerLabel(doc: Move) {
  const picker = sel('move');
  const option = [...picker.options].find((o) => o.value === doc.id);
  if (option) option.text = doc.name;
  else addOption(picker, doc.id, doc.name);
}

export function syncMovePicker(doc: Move) {
  updateMovePickerLabel(doc);
  sel('move').value = opened = doc.id;
  return selection.start();
}

export async function bindMovePicker(
  open: (value: unknown) => void,
  stop: () => void,
  store: VersionStore,
  source: MoveSource
): Promise<void> {
  const list = await fetch('/file-moves.json');
  if (!list.ok) throw new Error('Move list unavailable');
  const names: unknown = await list.json();
  if (!Array.isArray(names)) throw new Error('Invalid move list');
  const moves = sel('move');
  for (const id of names)
    if (typeof id === 'string' && /^[a-z][a-z0-9_]*$/.test(id) && !retiredMove(id)) {
      registerBundled(id);
      addOption(moves, id, id.replaceAll('_', ' '));
    }
  try {
    for (const id of (await store?.ids()) ?? []) {
      if (!retiredMove(id) && ![...moves.options].some((o) => o.value === id))
        addOption(moves, id, id.replaceAll('_', ' '));
    }
  } catch (e) {
    report('Local move list unavailable: ' + String(e));
  }
  if ([...moves.options].some((o) => o.value === 'snap_suplex')) moves.value = 'snap_suplex';
  const loadMove = async () => {
    const id = moves.value,
      active = selection.start();
    try {
      const value = await source(id);
      if (active() && moves.value === id) open(value);
    } catch (e) {
      if (!active() || moves.value !== id) return;
      if (opened !== undefined) moves.value = opened;
      report(String(e));
    }
  };
  moves.onchange = () => {
    stop();
    void loadMove().catch((e) => report(String(e)));
  };
  if (moves.value) await loadMove();
}

export const outcome = sel('outcome'),
  key = sel('key'),
  timeline = input('timeline');
export const rosterA = sel('attacker'),
  rosterB = sel('defender');

/** A restored revision can rename a move or change its outcomes. Update its label
 * without invalidating pending file/catalogue choices; preserve the active outcome if it exists. */
export function reconcileOutcomes(doc: Move | undefined) {
  if (doc) updateMovePickerLabel(doc);
  const start = document.getElementById('start-hit');
  if (start) start.hidden = !needsHit(doc);
  const previous = outcome.value;
  outcome.replaceChildren();
  for (const r of doc?.results ?? []) addOption(outcome, r.id);
  const chosen =
    doc?.results.find((r) => r.id === previous) ?? doc?.results.find((r) => r.id === 'hit') ?? doc?.results[0];
  outcome.value = chosen?.id ?? '';
  return chosen;
}

export function resetTimeline(
  result: Result | undefined,
  bindTick: (b: HTMLButtonElement, track: HTMLElement, result: Result, id: string, seconds: number) => void
) {
  key.replaceChildren();
  const ticks = element('ticks', HTMLDivElement);
  timeline.max = String(result ? lengthOf(result) : 0);
  timeline.value = '0';
  ticks.replaceChildren();
  if (!result) return;
  for (const p of result.poses) addOption(key, p.id, p.id + ' (' + p.seconds + 's)');
  for (const p of result.poses) {
    const tick = document.createElement('button');
    tick.textContent = p.id;
    tick.title = p.id + ' (' + p.seconds + 's)';
    tick.style.left = (lengthOf(result) ? (p.seconds / lengthOf(result)) * 100 : 0) + '%';
    bindTick(tick, ticks, result, p.id, p.seconds);
    ticks.append(tick);
  }
}

export function bindRosterReload(stop: () => void, loadMen: () => Promise<void>) {
  const reload = () => {
    stop();
    void loadMen().catch((e) => report(String(e)));
  };
  rosterA.onchange = reload;
  rosterB.onchange = reload;
}
