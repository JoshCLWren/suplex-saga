import { expect, test } from 'vitest';
import * as THREE from 'three';
import { rosterMeasurements } from '../src/scenes/three/fromFile/rosterMeasurements';
import { referenceSkeleton } from '../tools/moves/referenceRig';
import { surfaceAt } from '../src/scenes/three/fromFile/modelFit';
import { readMove } from '../src/data/moveFile/check';
import fixture from './fixtures/body_slam.json';
import { poseMen } from '../src/scenes/three/fromFile/pose';
import { capsuleFor } from '../src/scenes/three/fromFile/capsules';
import { length, mix, stance, sub } from '../src/data/moveFile/vec';

function layer(man: ReturnType<typeof referenceSkeleton>, group: THREE.Group, name: string, radius: number) {
  const positions: number[] = [],
    skinIndex: number[] = [],
    skinWeight: number[] = [];
  for (let i = 0; i < 16; i++) {
    const angle = (i * Math.PI) / 8;
    positions.push(radius * Math.cos(angle), 1.3, radius * Math.sin(angle));
    skinIndex.push(0, 0, 0, 0);
    skinWeight.push(1, 0, 0, 0);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndex, 4));
  geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeight, 4));
  const skin = new THREE.SkinnedMesh(geometry, new THREE.MeshBasicMaterial());
  skin.name = name;
  const bone = new THREE.Bone();
  bone.name = 'spine_03';
  skin.add(bone);
  group.add(skin);
  man.holder.updateMatrixWorld(true);
  skin.bind(new THREE.Skeleton([bone]));
  return skin;
}

test.each(['hidden ancestor', 'named gear ancestor', 'named hair ancestor'] as const)(
  '%s must not inflate a skinned body surface',
  (kind) => {
    const man = referenceSkeleton();
    const body = new THREE.Group();
    body.name = 'Wrestler Gearhart';
    man.holder.add(body);
    const nestedBody = new THREE.Group();
    nestedBody.name = 'HairlessBody';
    body.add(nestedBody);
    // Distinct nonuniform bind transforms: the measured width is 0.18m, not the local 0.15m.
    body.scale.set(1.2, 1, 0.8);
    const actual = layer(man, nestedBody, 'Hero_Body', 0.15);
    const excluded = new THREE.Group();
    excluded.name =
      kind === 'hidden ancestor' ? 'Alternate variant' : kind === 'named hair ancestor' ? 'HairMesh' : 'Outer Gear';
    if (kind === 'hidden ancestor') excluded.visible = false;
    const nested = new THREE.Group();
    nested.name = 'Unnamed render group';
    excluded.add(nested);
    man.holder.add(excluded);
    // The local mesh claims to be a body, but rendering depends on its ancestors.
    const overlay = layer(man, nested, 'TorsoDetail', 0.46);
    expect(actual.visible).toBe(true);
    expect(overlay.visible).toBe(true);
    const measured = rosterMeasurements(man, THREE);
    expect(measured.measured).toBe(1);
    expect(measured.radii.chest).toBeCloseTo(0.18);
    // Production body targets use the profile, also after the wrestler turns and moves.
    man.stand(stance(70, 0, 0), [0.3, 0.95, -0.2]);
    const axis = capsuleFor('defender', man, 'chest', measured.radii);
    const aim = surfaceAt(man, 'chest', [0, 0, 0], [0, 1, 1]);
    expect(length(sub(aim, axis.end))).toBeCloseTo(0.18);
    const attacker = referenceSkeleton();
    const slim = new THREE.Group();
    attacker.holder.add(slim);
    layer(attacker, slim, 'Body', 0.11);
    const other = rosterMeasurements(attacker, THREE);
    expect(other.radii.chest).toBeCloseTo(0.11);

    const read = readMove(fixture);
    if (!read.ok) throw Error(read.problems.join('; '));
    const p = structuredClone(read.move.results[0].poses[0]);
    p.attacker.hips = { from: 'start', forward: -0.35, up: 0.95, right: 0 };
    p.defender.hips = { from: 'start', forward: 0.35, up: 0.95, right: 0 };
    p.attacker.facing = 0;
    p.defender.facing = 180;
    p.attacker.chest = p.defender.chest = { bend: 0, side: 0, twist: 0 };
    p.attacker.rightHand = {
      shape: 'grip',
      target: { kind: 'body', who: 'defender', part: 'chest', offset: { forward: 0, up: 0, right: 0 } },
      palm: null,
      elbow: null,
    };
    p.attacker.leftHand.target = { kind: 'relaxed' };
    p.defender.leftHand.target = { kind: 'relaxed' };
    p.defender.rightHand.target = { kind: 'relaxed' };
    poseMen({ attacker, defender: man }, { from: p, to: p, share: 0 }, 'grapple');
    const target = surfaceAt(man, 'chest', [0, 0, 0], attacker.at('upperarm_r'));
    const palm = mix(attacker.at('hand_r'), attacker.at('middle_01_r'), 0.6);
    expect(length(sub(palm, target))).toBeLessThan(0.002);
    expect(length(sub(target, man.at('spine_03')))).toBeCloseTo(0.18);
  }
);
