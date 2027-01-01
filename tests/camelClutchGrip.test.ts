import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { readMove } from '../src/data/moveFile/check';
import { filePlayback } from '../src/scenes/three/fromFile/matchPlayback';
import { geometrySample, lowest, regionBones } from '../tools/moves/physicalRegions';
import { physicalModel } from '../tools/moves/physicalModel';
import { selectSkinRegion, skinProximity } from '../tools/moves/skinProximity';
import { joints, readHinge } from '../tools/moves/hingeReading';
import { defaults } from '../tools/moves/physicalCheck';

// Tight regional contact regression, not proof of no triangle penetration.
// The existing grip was 242–338 mm away from the head; the candidate is within 2 mm.
const gripGapMetres = 0.015;
test.each([
  ['kojiro-sakamoto', 'tane-whakatau'],
  ['tane-whakatau', 'kojiro-sakamoto'],
])(
  '%s keeps a real two-handed Camel Clutch grip on %s through the held cycle',
  async (giver, receiver) => {
    const read = readMove(JSON.parse(readFileSync('moves/camel_clutch.json', 'utf8')));
    if (!read.ok) throw Error(read.problems.join('; '));
    const move = read.move;
    const hit = move.results.find((result) => result.id === 'hit')!;
    const [a, d] = await Promise.all([physicalModel(giver), physicalModel(receiver)]);
    const player = filePlayback({ attacker: a.skeleton, defender: d.skeleton }, move, hit);
    const start = hit.poses.find((pose) => pose.id === hit.impact?.pose)!.seconds;
    const end = hit.poses.find((pose) => pose.id === hit.heldPose)!.seconds;
    const loop = hit.poses.find((pose) => pose.id === hit.heldLoopFrom)!.seconds;
    const samples = [
      ...new Set([start, loop, end, ...Array.from({ length: 9 }, (_, i) => start + ((end - start) * i) / 8)]),
    ].sort((left, right) => left - right);
    for (const seconds of samples) {
      player.draw(seconds * 1000);
      const actor = geometrySample(a.meshes, true);
      const taker = geometrySample(d.meshes, true);
      expect(actor.missingMeshes + taker.missingMeshes).toBe(0);
      for (const mesh of [actor, taker])
        expect(lowest(mesh.points)![1]).toBeGreaterThanOrEqual(-defaults.floorTolerance);
      const head = selectSkinRegion(
        { role: 'defender', model: d.id, part: 'head', bones: regionBones.head },
        taker.skin
      );
      for (const part of ['left_hand', 'right_hand'] as const) {
        const hand = selectSkinRegion({ role: 'attacker', model: a.id, part, bones: regionBones[part] }, actor.skin);
        const contact = skinProximity({ move: move.id, outcome: 'hit', seconds, pose: 'held' }, hand, head);
        expect(contact.kind, `${part} at ${seconds}`).toBe('sampled');
        if (contact.kind === 'sampled')
          expect(contact.distanceMetres, `${part} at ${seconds}`).toBeLessThan(gripGapMetres);
      }
      for (const joint of joints) {
        expect(readHinge(a.skeleton, joint).status, `giver ${joint}`).toBe('pass');
        expect(readHinge(d.skeleton, joint).status, `receiver ${joint}`).not.toBe('fail');
      }
    }
  },
  60000
);
