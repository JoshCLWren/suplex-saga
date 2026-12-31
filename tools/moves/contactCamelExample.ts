/** Reproducible Camel Clutch hold-anchor experiment, not a move rewrite or runtime feature. */
import { solveContacts, type Contact, type Control, type Controls } from '../../src/choreography/contactSolver';
import type { Move } from '../../src/data/moveFile/move';
import { momentAt } from '../../src/data/moveFile/sample';
import { mix } from '../../src/data/moveFile/vec';
import { measuredSize, surfaceAt } from '../../src/scenes/three/fromFile/modelFit';
import { sizeOf } from '../../src/scenes/three/fromFile/parts';
import { poseMen, type Men } from '../../src/scenes/three/fromFile/pose';
import { skeletonEvaluator, type AnchorReader, type BoneControl } from './choreographyContactAdapter';

export function camelContactExample(move: Move, men: Men) {
  const hit = move.results.find((r) => r.id === 'hit');
  const held = hit?.poses.find((p) => p.id === hit.heldPose);
  if (!hit || !held) throw Error('Expected a held hit pose');
  const moment = momentAt(move, hit, held.seconds, measuredSize(men.attacker), measuredSize(men.defender));
  const pose = moment.share < 0.5 ? moment.from.attacker : moment.to.attacker;
  const spread = (sizeOf(men.attacker) + sizeOf(men.defender)) / 2;
  const repose = (controls: Controls) => {
    const shift = (p: typeof moment.from) => ({
      ...p,
      attacker: {
        ...p.attacker,
        hips: {
          ...p.attacker.hips,
          forward: p.attacker.hips.forward + (controls.get('hips.forward') ?? 0) / spread,
          up: p.attacker.hips.up + (controls.get('hips.up') ?? 0) / sizeOf(men.attacker),
        },
      },
    });
    poseMen(men, { ...moment, from: shift(moment.from), to: shift(moment.to) }, move.category);
  };
  repose(new Map());
  const control: Control[] = [
      { id: 'hips.forward', unit: 'metres', initial: 0, min: -0.1, max: 0.28, step: 0.04 },
      { id: 'hips.up', unit: 'metres', initial: 0, min: -0.2, max: 0.08, step: 0.04 },
    ],
    bindings: BoneControl[] = [],
    readers: AnchorReader[] = [];
  const contacts: Contact[] = [];
  for (const s of ['l', 'r'] satisfies readonly string[]) {
    const hand = s === 'l' ? pose.leftHand : pose.rightHand;
    const target = hand.target;
    if (target.kind !== 'body') throw Error('Expected held body anchor');
    const man = men.attacker;
    const controlId = s + '.yaw';
    control.push({ id: controlId, unit: 'degrees', initial: s === 'l' ? 18 : -18, min: -24, max: 24, step: 6 });
    bindings.push({ id: controlId, skeleton: man, bone: 'upperarm_' + s, axis: [0, 1, 0] });
    const palm = s + '.palm',
      goal = s + '.target';
    readers.push(
      { id: palm, read: () => mix(man.at('hand_' + s), man.at('middle_01_' + s), 0.6) },
      {
        id: goal,
        read: () =>
          surfaceAt(
            men[target.who],
            target.part,
            [target.offset.forward, target.offset.up, target.offset.right],
            man.at('upperarm_' + s)
          ),
      }
    );
    contacts.push({ id: s + '.grip', a: palm, b: goal, hard: true, priority: 1, tolerance: 0.035, stiffness: 1 });
    // Both ankle and ball anchor are frozen, not just one 3D snapshot of the foot centre.
    for (const bone of ['foot_' + s, 'ball_' + s]) {
      const fixed = man.at(bone);
      readers.push({ id: bone, read: () => man.at(bone) }, { id: bone + '.fixed', read: () => fixed });
      contacts.push({
        id: bone + '.plant',
        a: bone,
        b: bone + '.fixed',
        tolerance: 0.005,
        hard: true,
        priority: 0,
        stiffness: 1,
      });
    }
  }
  const evaluate = skeletonEvaluator(repose, bindings, readers);
  return solveContacts({ controls: control, contacts, evaluate, maxEvaluations: 240, maxRefinements: 6 });
}
