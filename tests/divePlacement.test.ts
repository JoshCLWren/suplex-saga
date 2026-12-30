import { expect, test } from 'vitest';
import raw from '../moves/senton_bomb.json';
import { readMove } from '../src/data/moveFile/check';
import { divePlacement } from '../src/scenes/stage/divePlacement';
import { MATCH_STAGE_TURN } from '../src/scenes/three/matchAngle';

test('a mirrored dive starts on the real post and rejoins the authored defender-relative impact', () => {
  const checked = readMove(raw);
  if (!checked.ok) throw new Error(checked.problems.join('\n'));
  const move = checked.move;
  const result = move.results[0];
  const ring = { left: 75, right: 525, top: 140, bottom: 390, postLeft: 85, postRight: 515, postY: 160 };
  const floorY = 340;
  const scale = 110;
  const localDefender = 0.35;
  const localPad = -1.5 * Math.cos(MATCH_STAGE_TURN);
  const hit = result.poses.find((pose) => pose.id === result.impact?.pose)!.seconds * 1000;
  const release = result.poses.find((pose) => pose.attacker.hips.from !== 'corner')!.seconds * 1000;

  for (const direction of [1, -1] as const) {
    for (const target of [230, 380]) {
      const placement = divePlacement(move, result, ring, direction, scale, target, localDefender, floorY);
      const [x, y] = placement.at(0);
      const post = direction === 1 ? ring.postLeft : ring.postRight;
      expect(placement.origin + direction * (localPad + x) * scale).toBeCloseTo(post);
      expect(floorY - (1.3 + y) * scale).toBeCloseTo(ring.postY);
      expect(placement.origin + direction * localDefender * scale).toBeCloseTo(target);
      expect(placement.at(release)).toEqual([x, y]);
      expect(placement.at((hit + release) / 2)[0]).toBeCloseTo(x / 2);
      expect(placement.at(hit)[0]).toBeCloseTo(0);
      expect(placement.at(hit)[1]).toBeCloseTo(0);
    }
  }
});
