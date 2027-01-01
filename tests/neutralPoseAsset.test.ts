import * as THREE from 'three';
import { expect, test } from 'vitest';
import { neutralPoseJsonSchema, readNeutralPoses } from '../src/data/neutralPose';
import { neutralPoseData, neutralSupport } from '../src/data/neutralPoseData';
import { poseFor, type Pose } from '../src/scenes/three/poses';
import { Poser } from '../src/scenes/three/poser';
import { INHALE_TIRED, EXHALE_TIRED } from '../src/scenes/three/matchIdlePose';
import { NEUTRAL_GYM_FRAMES } from '../src/scenes/three/gymSheetFrames';
import { POSE, WALK_STEPS } from '../src/systems/paperDoll';
import { referenceSkeleton } from '../tools/moves/referenceRig';

const problems = (data: unknown): string[] => {
  const result = readNeutralPoses(data);
  return result.ok ? [] : result.problems;
};

test('the published neutral asset JSON Schema stays generated from the typed definition', async () => {
  expect(problems(neutralPoseData)).toEqual([]);
  await expect(`${JSON.stringify(neutralPoseJsonSchema(), null, 2)}\n`).toMatchFileSnapshot(
    '../poses/neutral.schema.json'
  );
});

test('neutral asset checker names malformed shape, tuple, values and semantic errors', () => {
  const d = neutralPoseData;
  expect(problems({ ...d, stand: undefined }).join('\n')).toContain('neutral.stand:');
  expect(problems({ ...d, format: 2 }).join('\n')).toContain('neutral.format:');
  expect(
    problems({
      ...d,
      idle: {
        ...d.idle,
        armL: [
          [0, -1],
          [0, -1, 0],
        ],
      },
    }).join('\n')
  ).toContain('exactly 3 items');
  expect(
    problems({
      ...d,
      idle: {
        ...d.idle,
        armL: [
          [0, -1, 2],
          [0, -1, 0],
        ],
      },
    }).join('\n')
  ).toContain('neutral.idle.armL[0][2]:');
  expect(
    problems({
      ...d,
      idle: {
        ...d.idle,
        armL: [
          [0, 0, 0],
          [0, -1, 0],
        ],
      },
    }).join('\n')
  ).toContain('direction cannot be zero');
  expect(problems({ ...d, stand: { ...d.stand, yaw: '68', extra: true } }).join('\n')).toContain('neutral.stand.yaw:');
  expect(problems({ ...d, stand: { ...d.stand, extra: true } }).join('\n')).toContain('unknown field');
  expect(problems({ ...d, breathLeanOffsets: [0, 1, 2] }).join('\n')).toContain('exactly 4 items');
  expect(problems({ ...d, idle: { ...d.idle, lean: 90 }, breathLeanOffsets: [0, 1, 0, 0] }).join('\n')).toContain(
    'idle lean plus offset'
  );
});

test('one asset drives the base neutral sheet frames with no second numeric pose copy', () => {
  const expected = [
    [POSE.IDLE, neutralSupport.idle],
    [POSE.STAND, neutralSupport.stand],
    [POSE.EXHAUSTED, neutralSupport.exhausted],
    ...Array.from(
      { length: WALK_STEPS },
      (_, i) =>
        [
          POSE.BREATH + i,
          { ...neutralSupport.idle, lean: neutralSupport.idle.lean + neutralPoseData.breathLeanOffsets[i] },
        ] as const
    ),
  ] as const;
  const legacyFrames = NEUTRAL_GYM_FRAMES.filter((frame) => frame !== INHALE_TIRED && frame !== EXHALE_TIRED);
  expect(expected.map(([frame]) => frame)).toEqual(legacyFrames);
  for (const [frame, pose] of expected) {
    expect(poseFor(frame)).toEqual(pose);
    expect(pose.planted).toBe(true);
    expect(pose.relaxedHands).toBe(true);
  }
  for (const k of ['stand', 'idle', 'exhausted'] as const) {
    expect(neutralSupport[k]).toEqual({ ...neutralPoseData[k], planted: true, relaxedHands: true });
  }
});

test.each(['small', 'huge'] as const)(
  'the shared neutral solver handles a %s reference body from the asset',
  (size) => {
    const render = (pose: Pose) => {
      const root = referenceSkeleton(size).holder;
      if (!(root instanceof THREE.Group)) throw Error('expected Three reference model');
      const holder = new THREE.Group();
      new Poser(THREE, root, holder).apply(pose);
      holder.updateMatrixWorld(true);
      const joints: number[][] = [];
      holder.traverse((node) => {
        if (node instanceof THREE.Bone) joints.push(node.getWorldPosition(new THREE.Vector3()).toArray());
      });
      expect(joints.length).toBeGreaterThan(20);
      expect(joints.flat().every(Number.isFinite)).toBe(true);
      return joints;
    };
    expect(render(poseFor(POSE.IDLE))).toEqual(render({ ...neutralPoseData.idle, planted: true, relaxedHands: true }));
    expect(render(poseFor(POSE.STAND))).toEqual(
      render({ ...neutralPoseData.stand, planted: true, relaxedHands: true })
    );
  }
);
