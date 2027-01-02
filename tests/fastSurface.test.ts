import { readFileSync } from 'node:fs';
import { Vector3 } from 'three';
import { beforeAll, describe, expect, test, vi } from 'vitest';
import { readMove } from '../src/data/moveFile/check';
import { filePlayback } from '../src/scenes/three/fromFile/matchPlayback';
import { bodyOf, measureFast } from '../tools/moves/fastPenetration';
import { measurePenetration, type RegionPenetration } from '../tools/moves/penetration';
import { preflightModel, type PreflightModel } from '../tools/moves/preflightCore';
import { geometrySample } from '../tools/moves/physicalRegions';

// The typed-array skinning and penetration reading (Josh, Jan 1 2027) must give the numbers the object-based code gave.
// Real models, real poses of anchor_armbar: positions against three's own skinning, and the penetration reading against
// `measurePenetration`, at poses far from one another (a refitted tree once failed exactly this).
vi.setConfig({ testTimeout: 300000 });
let attacker: PreflightModel, defender: PreflightModel;
beforeAll(async () => {
  attacker = await preflightModel('kojiro-sakamoto');
  defender = await preflightModel('tane-whakatau');
});
const move = () => {
  const read = readMove(JSON.parse(readFileSync('moves/anchor_armbar.json', 'utf8')));
  if (!read.ok) throw Error('anchor_armbar must pass the schema');
  return read.move;
};
const POSES = ['capture', 'leg_over', 'held'];

describe('fast skinning and penetration', () => {
  test('skinned positions equal three.js getVertexPosition times matrixWorld', () => {
    const m = move();
    const result = m.results[0];
    const player = filePlayback(
      { attacker: attacker.physical.skeleton, defender: defender.physical.skeleton },
      m,
      result
    );
    const v = new Vector3();
    let worst = 0;
    for (const id of POSES) {
      player.draw(result.poses.find((p) => p.id === id)!.seconds * 1000);
      for (const model of [attacker, defender]) {
        const points = geometrySample(model.physical.meshes, true, false).points;
        let k = 0;
        for (const mesh of model.physical.meshes) {
          mesh.updateWorldMatrix(true, false);
          for (let i = 0; i < mesh.geometry.getAttribute('position').count; i++, k++) {
            mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld);
            worst = Math.max(
              worst,
              Math.abs(v.x - points[k][0]),
              Math.abs(v.y - points[k][1]),
              Math.abs(v.z - points[k][2])
            );
          }
        }
      }
    }
    expect(worst).toBeLessThan(1e-6);
  });

  test('the fast penetration reading equals the object-based one at poses far apart', () => {
    const m = move();
    const result = m.results[0];
    const player = filePlayback(
      { attacker: attacker.physical.skeleton, defender: defender.physical.skeleton },
      m,
      result
    );
    const a = bodyOf(attacker.physical.meshes),
      d = bodyOf(defender.physical.meshes);
    const key = (r: RegionPenetration) =>
      `${r.attacker}|${r.defender}|${r.crossings}|${r.penetrating}|${r.depth.toFixed(5)}`;
    for (const id of POSES) {
      player.draw(result.poses.find((p) => p.id === id)!.seconds * 1000);
      const slow = measurePenetration(
        {
          attacker: geometrySample(attacker.physical.meshes, true, true),
          defender: geometrySample(defender.physical.meshes, true, true),
        },
        []
      );
      a.update();
      d.update();
      const fast = measureFast(a, d, []);
      expect(fast.status).toBe('measured');
      expect(slow.status).toBe('measured');
      if (fast.status !== 'measured' || slow.status !== 'measured') return;
      expect(fast.regions.length).toBeGreaterThan(0);
      expect(fast.regions.map(key).sort()).toEqual(slow.regions.map(key).sort());
    }
  });
});
