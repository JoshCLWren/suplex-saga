import { expect, test } from 'vitest';
import { readFileSync } from 'node:fs';
import { readMove } from '../src/data/moveFile/check';
import { mix, sub, length, type Vec } from '../src/data/moveFile/vec';
import { segmentDistance } from '../src/data/moveFile/clipping';
import { capsuleFor } from '../src/scenes/three/fromFile/capsules';
import { setSurfaceProfile, measuredSize } from '../src/scenes/three/fromFile/modelFit';
import { filePlayback } from '../src/scenes/three/fromFile/matchPlayback';
import { rig } from './support/rig';

test('game file playback selects size-specific pose and stops palm and sole on each opponent’s own surface', () => {
  const read = readMove(JSON.parse(readFileSync('tests/fixtures/body_slam.json', 'utf8')));
  if (!read.ok) throw Error('Fixture invalid');
  const move = read.move,
    result = move.results[0];
  const first = structuredClone(result.poses[0]);
  first.attacker.hips.forward = -0.23;
  first.defender.hips.forward = 0.14;
  first.defender.hips.up = 0.73;
  first.attacker.rightHand.target = {
    kind: 'body',
    who: 'defender',
    part: 'chest',
    offset: { forward: 0, up: 0, right: 0 },
  };
  first.attacker.rightFoot.target = {
    kind: 'body',
    who: 'defender',
    part: 'left_shin',
    offset: { forward: 0, up: 0, right: 0 },
  };
  first.attacker.rightFoot.touches = 'sole';
  result.poses = [first, { ...structuredClone(first), id: 'end', seconds: 1 }];
  const overridden = structuredClone(first.defender);
  overridden.hips.right = 0.08;
  move.sizeOverrides = result.poses.map((p) => ({
    result: result.id,
    pose: p.id,
    who: 'defender',
    attackerSize: 'small',
    defenderSize: 'huge',
    man: structuredClone(overridden),
  }));
  const draw = (chest: number, shin: number, defenderSize: number) => {
    const men = { attacker: rig(0.9), defender: rig(defenderSize) };
    setSurfaceProfile(men.defender, { chest, left_shin: shin });
    const player = filePlayback(men, move, result);
    player.draw(100);
    const hand = mix(men.attacker.at('hand_r'), men.attacker.at('middle_01_r'), 0.6);
    const ankle = men.attacker.at('foot_r');
    const sole: Vec = [ankle[0], ankle[1] - men.attacker.stood('foot_r')[1], ankle[2]];
    return { men, hand, sole };
  };
  const thin = draw(0.09, 0.045, 1.2),
    thick = draw(0.2, 0.09, 1.2);
  for (const [r, chest, shin] of [
    [thin, 0.09, 0.045],
    [thick, 0.2, 0.09],
  ] as const) {
    const torso = capsuleFor('defender', r.men.defender, 'chest', { chest });
    const shank = capsuleFor('defender', r.men.defender, 'left_shin', { left_shin: shin });
    expect(measuredSize(r.men.attacker)).toBe('small');
    expect(measuredSize(r.men.defender)).toBe('huge');
    expect(r.men.defender.at('pelvis')[2]).toBeCloseTo(
      0.08 * ((r.men.attacker.height() + r.men.defender.height()) / 3.6)
    );
    expect(Math.abs(segmentDistance(r.hand, r.hand, torso.start, torso.end) - chest)).toBeLessThan(0.04);
    expect(Math.abs(segmentDistance(r.sole, r.sole, shank.start, shank.end) - shin)).toBeLessThan(0.04);
  }
  expect(length(sub(thick.hand, thin.hand))).toBeGreaterThan(0.07);
  expect(length(sub(thick.sole, thin.sole))).toBeGreaterThan(0.03);
  expect(draw(0.09, 0.045, 1).men.defender.at('pelvis')[2]).toBeCloseTo(0);
});
