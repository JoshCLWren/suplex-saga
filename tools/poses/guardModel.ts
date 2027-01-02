// Loads a source-quality wrestler headlessly and reads the solved joint positions after the game's own poser.
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { Poser } from '../../src/scenes/three/poser';
import type { Pose } from '../../src/scenes/three/poses';
import { sourceQualityModel } from '../../src/data/sourceQualityModels';
import { ARM_JOINTS, TORSO_JOINTS, type Joints } from '../../src/systems/guardSkeleton';
import type { Triple } from '../../src/systems/guardValidator';
import { parseGeometryGlb } from '../moves/physicalModel';

const BONES = [...TORSO_JOINTS, ...ARM_JOINTS.left, ...ARM_JOINTS.right];

export async function loadModel(id: string) {
  const asset = sourceQualityModel(id);
  if (!asset) throw new Error(`no source-quality model ${id}`);
  const scene = await parseGeometryGlb(readFileSync(asset.model));
  const holder = new THREE.Group();
  const poser = new Poser(THREE, scene, holder);
  const at = new THREE.Vector3();
  return {
    pose(pose: Pose): Joints {
      poser.apply(pose);
      holder.updateMatrixWorld(true);
      const joints: Record<string, Triple | undefined> = {};
      for (const name of BONES) {
        const bone = scene.getObjectByName(name);
        joints[name] = bone ? (bone.getWorldPosition(at).toArray() as unknown as Triple) : undefined;
      }
      return joints;
    },
  };
}
