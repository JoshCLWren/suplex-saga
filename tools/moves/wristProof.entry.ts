/** Numerical proof only. No move files modified and no production entry imports this. */
import { readMove } from '../../src/data/moveFile/check';
import { length, mix, sub } from '../../src/data/moveFile/vec';
import { filePlayback } from '../../src/scenes/three/fromFile/matchPlayback';
import { surfaceAt } from '../../src/scenes/three/fromFile/modelFit';
import { rosterMeasurements } from '../../src/scenes/three/fromFile/rosterMeasurements';
import { Skeleton } from '../../src/scenes/three/fromFile/skeleton';
import { drawing } from './drawing.entry';
import press from '../../moves/anvil_press_slam.json';

async function wristProof() {
  const { models, three, clone } = await drawing(false);
  const rows = [];
  const starters = ['kojiro-sakamoto', 'tane-whakatau'];
  for (const [a, d] of [starters, [...starters].reverse()]) {
    const men = {
      attacker: new Skeleton(three, clone(await models.model(a))),
      defender: new Skeleton(three, clone(await models.model(d))),
    };
    rosterMeasurements(men.attacker, three);
    rosterMeasurements(men.defender, three);
    for (const flexion of [null, 20]) {
      const checked = readMove(structuredClone(press));
      if (!checked.ok) throw Error(checked.problems.join('; '));
      const move = checked.move,
        result = move.results.find((r) => r.id === 'hit')!;
      const p = result.poses.find((p) => p.id === 'frame_24')!,
        hand = p.attacker.rightHand;
      if (flexion !== null) hand.articulation = { flexion, deviation: -8, curl: 0.35 };
      const t = hand.target;
      if (t.kind !== 'body') throw Error('missing support target');
      const play = filePlayback(men, move, result);
      const sample = () => {
        play.draw(p.seconds * 1000);
        const centre = mix(men.attacker.at('hand_r'), men.attacker.at('middle_01_r'), 0.6);
        const target = surfaceAt(
          men[t.who],
          t.part,
          [t.offset.forward, t.offset.up, t.offset.right],
          men.attacker.at('upperarm_r')
        );
        return { gapMm: length(sub(centre, target)) * 1000, hand: men.attacker.turned('hand_r') };
      };
      const first = sample();
      play.draw(0);
      const rewind = sample();
      if (JSON.stringify(first) !== JSON.stringify(rewind)) throw Error('rewind drift');
      rows.push({ attacker: a, defender: d, flexion, ...first });
    }
  }
  return rows;
}
Object.assign(window, { wristProof });
