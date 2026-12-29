import { expect, it } from 'vitest';
import german from '../moves/german_suplex.json';
import { readMove } from '../src/data/moveFile/check';
import { momentAt } from '../src/data/moveFile/sample';
import { poseMen } from '../src/scenes/three/fromFile/pose';
import { Envelope } from '../tools/moves/editorBounds';
import { fitView, project } from '../tools/moves/editorView';
import { referenceSkeleton } from '../tools/moves/referenceRig';

it('keeps the travelling German suplex inside both edges, using one camera throughout', () => {
  const read = readMove(german);
  if (!read.ok) throw Error(read.problems.join('\n'));
  const move = read.move;
  const hit = move.results[0];
  const men = { attacker: referenceSkeleton(), defender: referenceSkeleton() };
  const bounds = new Envelope();
  for (const key of hit.poses) {
    poseMen(men, momentAt(move, hit, key.seconds, 'medium', 'medium'), move.category);
    for (const man of [men.attacker, men.defender]) {
      for (const bone of ['Head', 'pelvis', 'hand_l', 'hand_r', 'foot_l', 'foot_r']) bounds.include([man.at(bone)]);
    }
  }
  const corners = bounds.corners();
  const view = fitView('orbit', Math.atan2(1.5, 9), Math.atan2(1.3, Math.hypot(1.5, 9)), corners, 520, 520);
  for (const point of corners) {
    for (const coordinate of project(point, view, 520, 520)) {
      expect(coordinate).toBeGreaterThan(0);
      expect(coordinate).toBeLessThan(520);
    }
  }
});
