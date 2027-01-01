import raw from '../../../tests/fixtures/legacy-grapple-ready.json';
import { matchFiles, resultOf } from '../../../src/data/moveFile/catalogue';
import { readMove } from '../../../src/data/moveFile/check';
import { pairScene, PAIR_W, PAIR_H } from '../../../src/scenes/three/pairRenderer';
import type { Move } from '../../../src/data/moveFile/move';

function fixture(withProp: boolean): Move {
  const parsed = readMove(raw);
  if (!parsed.ok) throw Error(parsed.problems.join('\n'));
  const m = structuredClone(parsed.move);
  m.id = withProp ? 'reference_chair' : 'reference_unarmed';
  m.name = withProp ? 'Reference chair' : 'Reference unarmed';
  m.status = 'ready';
  m.category = 'weapon';
  for (const r of m.results) {
    const b = r.poses[1],
      c = r.poses[2];
    if (!b || !c) throw Error('fixture needs three keys');
    r.props = withProp
      ? [
          {
            id: 'chair_use',
            item: 'chair',
            who: 'attacker',
            hand: r.id === 'blocked' ? 'both' : 'right',
            fromPose: b.id,
            toPose: c.id,
            angles: [
              { id: b.id, points: { forward: 1, up: 1, right: 0 } },
              { id: c.id, points: { forward: 1, up: -1, right: 0 } },
            ],
          },
        ]
      : [];
  }
  return m;
}
async function run() {
  const resultRows = [];
  const a = matchFiles.put(fixture(true)),
    b = matchFiles.put(fixture(false));
  if (!a.ok || !b.ok) throw Error('Ready fixture invalid');
  const canvas = () => {
    const c = document.createElement('canvas');
    c.width = PAIR_W;
    c.height = PAIR_H;
    document.body.append(c);
    return c;
  };
  for (const outcome of ['land', 'dodge', 'block'] as const) {
    const r = resultOf(a.move, outcome),
      bare = resultOf(b.move, outcome);
    if (!r || !bare) throw Error('Missing outcome');
    const withCanvas = canvas(),
      withoutCanvas = canvas();
    const prop = await pairScene(withCanvas, a.move.id, 'reference-a', 'reference-b', { move: a.move, result: r });
    const empty = await pairScene(withoutCanvas, b.move.id, 'reference-a', 'reference-b', {
      move: b.move,
      result: bare,
    });
    if (!prop || !empty) throw Error('No scene');
    const compare = (seconds: number) => {
      prop.draw(seconds * 1000);
      empty.draw(seconds * 1000);
      const x = withCanvas.getContext('2d')!.getImageData(0, 0, PAIR_W, PAIR_H).data;
      const y = withoutCanvas.getContext('2d')!.getImageData(0, 0, PAIR_W, PAIR_H).data;
      let differences = 0;
      for (let i = 0; i < x.length; i += 4)
        if (x[i] !== y[i] || x[i + 1] !== y[i + 1] || x[i + 2] !== y[i + 2] || x[i + 3] !== y[i + 3]) differences++;
      return differences;
    };
    const start = r.poses[1].seconds,
      finish = r.poses[2].seconds;
    resultRows.push({
      outcome,
      before: compare(0),
      first: compare(start),
      mid: compare((start + finish) / 2),
      last: compare(finish),
      after: compare(finish + 0.001),
      rewind: compare(start),
    });
    prop.dispose();
    empty.dispose();
  }
  document.getElementById('result')!.textContent = JSON.stringify(resultRows);
}
void run().catch((e: unknown) => {
  document.getElementById('result')!.textContent = String(e);
});
