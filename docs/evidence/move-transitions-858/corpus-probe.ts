import { completeMoves } from './tools/moves/segments/catalogue';
import { phases } from './tools/moves/segments/phases';
import { planTransition } from './tools/moves/segments/transitions';
import type { SegmentSelection, TransitionGeometry } from './tools/moves/segments/transitionTypes';
const geometry: TransitionGeometry = {
  attackerModel: 'kojiro-sakamoto',
  defenderModel: 'tane-whakatau',
  sizes: { attacker: 'medium', defender: 'medium' },
  spread: 1,
  height: { attacker: 1, defender: 1 },
  corner: 2.07,
};
const selections: SegmentSelection[] = [];
for (const move of completeMoves().filter((m) => m.status === 'ready'))
  for (const result of move.results)
    for (const group of phases(move.id, result)) {
      const last = group.keys.at(-1);
      if (!last) throw Error('Empty source phase');
      selections.push({ move, result: result.id, segment: group.name, from: group.keys[0].id, to: last.id });
    }
let direct = 0,
  bridge = 0,
  blocks = 0;
const found = [];
const reasons: Record<string, number> = {};
const dispositions: Record<string, number> = {};
for (const exit of selections)
  for (const entry of selections) {
    if (exit === entry) continue;
    if (exit.move.id !== entry.move.id && exit.move.category !== entry.move.category) continue;
    const plan = planTransition({ exit, entry, geometry, frame: 'shared' });
    if (plan.kind === 'bridge') {
      bridge++;
      found.push({ kind: plan.kind, exit: plan.exit, entry: plan.entry });
    } else if (plan.kind === 'direct') {
      direct++;
      found.push({ kind: plan.kind, exit: plan.exit, entry: plan.entry });
    } else {
      blocks++;
      reasons[plan.code] = (reasons[plan.code] ?? 0) + 1;
      dispositions[plan.disposition] = (dispositions[plan.disposition] ?? 0) + 1;
    }
  }
console.log(JSON.stringify({ direct, bridge, blocks, reasons, dispositions, found }, null, 2));
