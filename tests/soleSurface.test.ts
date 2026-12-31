import { expect, test } from 'vitest';
import {
  Bone,
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  MeshBasicMaterial,
  Skeleton,
  SkinnedMesh,
  Uint16BufferAttribute,
} from 'three';
import { SoleSurface } from '../src/scenes/three/soleSurface';

test('ground measurement follows each visible skinned foot, not the bone centre or a hidden variant', () => {
  const root = new Group();
  const left = new Bone();
  left.name = 'foot_l';
  left.position.y = 0.12;
  const right = new Bone();
  right.name = 'foot_r';
  right.position.y = 0.15;
  const other = new Bone();
  other.name = 'pelvis';
  const make = (hidden = false) => {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute([0, 0.02, -0.15, 0, 0.04, 0.15, 0, -0.4, 0], 3));
    geometry.setAttribute('skinIndex', new Uint16BufferAttribute([0, 0, 0, 0, 1, 0, 0, 0, 2, 0, 0, 0], 4));
    geometry.setAttribute('skinWeight', new Float32BufferAttribute([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], 4));
    const mesh = new SkinnedMesh(geometry, new MeshBasicMaterial());
    mesh.add(left, right, other);
    root.add(mesh);
    root.updateMatrixWorld(true);
    mesh.bind(new Skeleton([left, right, other]));
    mesh.visible = !hidden;
    return mesh;
  };
  const mesh = make();
  const soles = new SoleSurface(root);
  expect(soles.low('l')).toBeCloseTo(0.02);
  expect(soles.low('r')).toBeCloseTo(0.04);
  expect(soles.low()).toBeCloseTo(0.02);
  left.position.y += 0.2;
  root.updateMatrixWorld(true);
  mesh.skeleton.update();
  expect(soles.low('l')).toBeCloseTo(0.22);
  expect(soles.low()).toBeCloseTo(0.04);
  mesh.visible = false;
  expect(new SoleSurface(root).low()).toBeUndefined();
});
