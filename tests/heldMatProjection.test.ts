import { expect, test } from 'vitest';
import * as THREE from 'three';
import { heldMatSlope, shearHeldProjection } from '../src/scenes/stage/heldMatProjection';
import { physicalModel } from '../tools/moves/physicalModel';
import { filePlayback } from '../src/scenes/three/fromFile/matchPlayback';
import { bodyCapsules } from '../src/scenes/three/fromFile/capsules';
import { readMove } from '../src/data/moveFile/check';
import { segmentDistance } from '../src/data/moveFile/clipping';
import { MATCH_STAGE_TURN } from '../src/scenes/three/matchAngle';
import { ringProjection, ringRopes } from '../src/scenes/three/ring3d';
import { ARENA_RING_BOUNDS, stageRingGeometry } from '../src/scenes/battle/ringGeometry';
import { crossesRopePlane } from '../src/scenes/stage/nativeRopeContact';
import type { Vec } from '../src/data/moveFile/vec';
import camel from '../moves/camel_clutch.json';
import preChinFix from './fixtures/camel-clutch-pre-chin-fix.tree.json';
import library from '../move-trees/examples/camel_clutch.library.json';
import { readMoveTree } from '../tools/moves/treeCompile';

test('depth shear preserves native upright metre and shared contact, only projected local depth changes screen y', () => {
  const camera = new THREE.OrthographicCamera(-3, 3, 3, -1, 0.1, 30);
  camera.position.set(0, 0, 10);
  camera.updateMatrixWorld(true);
  const projected = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).project(camera);
  const before = projected(0.2, 0.4, 0.3),
    origin = projected(0.2, 0.4, 0);
  const metres = projected(0.2, 1.4, 0.3).y - before.y;
  shearHeldProjection(camera.projectionMatrix.elements, 0.2, 10);
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  const after = projected(0.2, 0.4, 0.3);
  expect(after.x).toBeCloseTo(before.x, 12);
  expect(after.y).toBeCloseTo(before.y - 0.2 * 0.3 * metres, 12);
  expect(projected(0.2, 0.4, 0).y).toBeCloseTo(origin.y, 12);
  expect(projected(0.2, 1.4, 0.3).y - after.y).toBeCloseTo(metres, 12);
});

// Preserve the measured pre-grip pose that established this projection regression.
// Current grip geometry must independently clear the same physical rope.
test.each(['historical', 'current'] as const)(
  'actual fitted Preecha/Haoran head clears the near middle rope (%s)',
  async (variant) => {
    const [a, b] = await Promise.all([physicalModel('preecha-rattanakul'), physicalModel('haoran-deng')]);
    const read = variant === 'historical' ? readMoveTree(preChinFix, [library]) : readMove(camel);
    if (!read.ok) throw Error(read.problems.join('; '));
    const file = read.move,
      result = file.results.find((r) => r.id === 'hit')!;
    const motion = filePlayback({ attacker: a.skeleton, defender: b.skeleton }, file, result, {
      defenderKnockout: true,
    });
    motion.draw(motion.held!);
    const shapes = bodyCapsules('defender', b.skeleton, b.profile.radii);
    const head = shapes.find((c) => c.part === 'head')!;
    const mat = { left: 283.375, right: 740.625, top: 301.25, bottom: 394 };
    const bounds = ARENA_RING_BOUNDS.arena_indie;
    const width = (mat.right - mat.left) / (bounds.matRight - bounds.matLeft),
      height = (mat.bottom - mat.top) / (bounds.matBottom - bounds.matTop);
    const left = mat.left - width * bounds.matLeft,
      top = mat.top - height * bounds.matTop;
    const ring = stageRingGeometry(mat, bounds, { left, top, width, height }, true, true);
    const at = {
      origin: 332.16836751964854,
      floor: ring.nativeDepth!.floor(0.225),
      metre: 119.07695878181562,
      dir: -1 as const,
    };
    const slope = heldMatSlope(ring, at.floor, at.metre);
    expect(slope).toBeGreaterThan(0);
    const rope = ringRopes().find((r) => r.side === 'near' && r.height === 0.75)!;
    const projectRope = (p: Vec): Vec => {
      const [x, y] = ringProjection(p);
      return [left + x * width, top + y * height, 0];
    };
    const cos = Math.cos(MATCH_STAGE_TURN),
      sin = Math.sin(MATCH_STAGE_TURN);
    const projectHead = (p: Vec, tilt: number): Vec => [
      at.origin + at.dir * (cos * p[0] + sin * p[2]) * at.metre,
      at.floor - (p[1] - tilt * (-sin * p[0] + cos * p[2])) * at.metre,
      0,
    ];
    const clearance = (tilt: number) =>
      segmentDistance(
        projectHead(head.start, tilt),
        projectHead(head.end, tilt),
        projectRope(rope.from),
        projectRope(rope.to)
      );
    if (variant === 'historical') expect(clearance(0)).toBeLessThan(head.radius * at.metre);
    expect(clearance(slope)).toBeGreaterThan(head.radius * at.metre);
    expect(crossesRopePlane(shapes, at, ring)).toBe(false);
  },
  30000
);
