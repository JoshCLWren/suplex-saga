import type { Move } from '../../src/data/moveFile/move';
import { turnEdit, type BlendRange, type EditScope, type TurnChannel } from './editorBlend';
import { selectionAt } from './editorEdit';

export function blendRange(): BlendRange {
  const before = document.getElementById('blend-before');
  const after = document.getElementById('blend-after');
  if (!(before instanceof HTMLInputElement) || !(after instanceof HTMLInputElement))
    throw new Error('No blend controls.');
  const seconds = (v: HTMLInputElement) => Math.max(0, Math.min(30, Number(v.value) || 0));
  return { before: seconds(before), after: seconds(after) };
}
export function blendNotice(move: Move, changed: Move, selected: EditScope): string {
  const result = move.results.find((r) => r.id === selected.result);
  const keys = (result?.poses ?? []).filter((p) => {
    const s: Parameters<typeof selectionAt>[1] = { ...selected, pose: p.id, handle: 'hips' };
    return JSON.stringify(selectionAt(move, s).man) !== JSON.stringify(selectionAt(changed, s).man);
  });
  return keys.length ? 'Edited keys: ' + keys.map((p) => p.id).join(', ') : 'No key changed.';
}
const channels: TurnChannel[] = [
  'facing',
  'pitch',
  'roll',
  'chest.bend',
  'chest.side',
  'chest.twist',
  'head.nod',
  'head.turn',
];

export function turnPanel(options: {
  current: () => Move | undefined;
  select: (who: 'attacker' | 'defender') => EditScope | undefined;
  commit: (next: Move) => void;
  report: (message: string) => void;
}): void {
  const actor = document.getElementById('turn-who');
  const field = document.getElementById('turn-channel');
  const degrees = document.getElementById('turn-degrees');
  const apply = document.getElementById('turn-apply');
  if (
    !(actor instanceof HTMLSelectElement) ||
    !(field instanceof HTMLSelectElement) ||
    !(degrees instanceof HTMLInputElement) ||
    !(apply instanceof HTMLButtonElement)
  )
    throw new Error('No turn controls.');
  apply.onclick = () => {
    try {
      const old = options.current();
      const who = actor.value === 'defender' ? 'defender' : 'attacker';
      const channel = channels.find((c) => c === field.value);
      const selected = options.select(who);
      if (!old || !selected || !channel) throw new Error('Pause and select a named key first.');
      const range = blendRange();
      if (!degrees.value.trim()) throw new Error('Enter a signed number of degrees.');
      const next = turnEdit(old, selected, channel, Number(degrees.value), range);
      options.commit(next);
      options.report(blendNotice(old, next, selected));
    } catch (error) {
      options.report(String(error));
    }
  };
}
