import { readFileSync, writeFileSync } from 'node:fs';
import { readMove } from '../src/data/moveFile/check';
import { sizeOf } from '../src/scenes/three/fromFile/parts';
import { cornerX } from '../src/scenes/three/fromFile/pose';
import { physicalModel } from '../tools/moves/physicalModel';
import { physicalScan, defaults } from '../tools/moves/physicalCheck';
import { planTransition } from '../tools/moves/segments/transitions';
import { transitionAssemblyProblems, transitionEntries } from '../tools/moves/segments/transitionTree';
import { assessTransitionGeometry, type TransitionGeometry } from '../tools/moves/segments/transitionTypes';
import { readMoveTree } from '../tools/moves/treeCompile';
import type { MoveTree, NamedPose, TimelineEntry } from '../tools/moves/treeSpec';
const checked = readMove(JSON.parse(readFileSync('moves/knife_edge_chop.json', 'utf8')));
if (!checked.ok) throw Error(checked.problems.join('; '));
const move = checked.move;
const outgoing = move.results.find((r) => r.id === 'blocked'),
  incoming = move.results.find((r) => r.id === 'miss');
if (!outgoing || !incoming || !incoming.impact) throw Error('Missing source outcomes');
const all = [];
for (const [a, b] of [
  ['kojiro-sakamoto', 'tane-whakatau'],
  ['tane-whakatau', 'kojiro-sakamoto'],
]) {
  const models = { attacker: await physicalModel(a), defender: await physicalModel(b) };
  const ah = sizeOf(models.attacker.skeleton),
    bh = sizeOf(models.defender.skeleton);
  const geometry: TransitionGeometry = {
    attackerModel: a,
    defenderModel: b,
    sizes: { attacker: models.attacker.size, defender: models.defender.size },
    spread: (ah + bh) / 2,
    height: { attacker: ah, defender: bh },
    corner: cornerX(move.category),
  };
  const plan = planTransition({
    exit: { move, result: 'blocked', segment: 'recovery', from: 'release', to: 'finish' },
    entry: { move, result: 'miss', segment: 'attempt', from: 'start', to: 'finish' },
    geometry,
    frame: 'shared',
  });
  if (plan.kind !== 'bridge') throw Error(JSON.stringify(plan));
  const keys = outgoing.poses.slice(outgoing.poses.findIndex((p) => p.id === 'release'));
  const start = keys[0].seconds,
    poses: NamedPose[] = [],
    timeline: TimelineEntry[] = [];
  for (const p of keys) {
    const name = 'source_' + p.id;
    poses.push({ kind: 'pose', id: name, attacker: p.attacker, defender: p.defender });
    timeline.push({ kind: 'key', id: p.id, seconds: p.seconds - start, ease: p.ease, pose: name });
  }
  const exit = keys.at(-1);
  if (!exit) throw Error('No exit');
  const e = transitionEntries(plan, 'seam', exit.id, exit.seconds - start);
  const { format: _format, results: _results, ...meta } = move,
    { poses: _old, ...metadata } = incoming;
  const tree: MoveTree = {
    ...meta,
    id: 'chop_transition_probe',
    status: 'draft',
    format: 'move-tree/1',
    sizeOverrides: [],
    poses: [...poses, ...e.poses],
    segments: [],
    results: [
      {
        ...metadata,
        impact: { ...incoming.impact, pose: e.entryKeyMap[incoming.impact.pose] },
        timeline: [...timeline, ...e.timeline],
      },
    ],
  };
  const resolved = readMoveTree(tree);
  if (!resolved.ok) throw Error(resolved.problems.join('; '));
  const result = resolved.move.results[0],
    assembly = transitionAssemblyProblems(plan, e, result);
  if (assembly.length) throw Error(assembly.join('; '));
  const first = result.poses.find((p) => p.id === e.entryKeyMap.start);
  if (!first) throw Error('Missing entry');
  const from = e.exitSeconds,
    to = first.seconds;
  // Use the actual source-model checker; retain its fail/unknown rather than certify this sample window.
  const records = [...physicalScan(resolved.move, models, { ...defaults, hz: 15, outcome: 'miss', crossings: true })];
  const original = [...physicalScan(move, models, { ...defaults, hz: 15, outcome: 'miss', crossings: true })];
  const seam = records.filter((f) => f.seconds >= from - 1e-8 && f.seconds <= to + 1e-8);
  const counts = (v: typeof records) =>
    v.reduce<Record<string, number>>((n, r) => {
      const k = r.category + ':' + r.status;
      n[k] = (n[k] ?? 0) + 1;
      return n;
    }, {});
  const summary = {
    models: {
      attacker: { id: a, sha256: models.attacker.sha256, size: models.attacker.size },
      defender: { id: b, sha256: models.defender.sha256, size: models.defender.size },
    },
    geometry,
    bridge: {
      from,
      to,
      keys: plan.keys.map((k) => ({ id: k.id, seconds: k.seconds })),
      velocity: plan.velocity,
      contacts: plan.contacts,
    },
    assembly,
    wholeCounts: counts(records),
    seamCounts: counts(seam),
    seamResult: assessTransitionGeometry(seam),
    failedWhole: records.filter((f) => f.status === 'fail'),
    originalCounts: counts(original),
    originalFails: original.filter((f) => f.status === 'fail'),
    records: seam,
  };
  all.push(summary);
  console.log(
    JSON.stringify({
      models: summary.models,
      bridge: summary.bridge,
      whole: summary.wholeCounts,
      original: summary.originalCounts,
      seam: summary.seamCounts,
      status: summary.seamResult.status,
    })
  );
}
writeFileSync('transition-proof/actualSeam.json', JSON.stringify(all, null, 2) + '\n');
