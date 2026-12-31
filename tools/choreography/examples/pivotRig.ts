/** Actual Three.js scene-graph/mesh fixture, deliberately not a skeletal human or a physics simulation. */
import { BoxGeometry, Mesh, MeshBasicMaterial, Object3D, Vector3 } from 'three';
import type { Anchors, Controls, Point3 } from '../../../src/choreography/contactSolver';
import { DANCER, RIBBON, FLOOR } from './pivotSource';

export type StudioSample = {
  heading: number;
  freeFootLift: number;
  armLift: number;
  ribbonAngle: number;
  gripOffset: number;
};
export const anchorIds = {
  planted: DANCER + '/left-sole',
  floor: FLOOR + '/point',
  hand: DANCER + '/right-hand',
  grip: RIBBON + '/handle',
};
const leftX = -0.18,
  leftZ = 0.04,
  footCentre = -0.96,
  sole = -0.04;
const point = (v: Vector3): Point3 => [v.x, v.y, v.z];

export function studioRig() {
  const scene = new Object3D(),
    body = new Object3D();
  body.name = DANCER;
  scene.add(body);
  const material = new MeshBasicMaterial();
  const footGeometry = new BoxGeometry(0.12, 0.08, 0.23);
  const foot = () => new Mesh(footGeometry, material);
  const left = foot(),
    right = foot();
  body.add(left, right);
  const hand = new Object3D();
  body.add(hand);
  const prop = new Object3D();
  prop.name = RIBBON;
  hand.add(prop);
  // The prop has an explicit rigid attachment at the hand and a separately authored spin.
  // Its handle is local origin; a bad independent offset deliberately breaks this grip.
  const ribbonGeometry = new BoxGeometry(0.035, 0.32, 0.035);
  const ribbon = new Mesh(ribbonGeometry, material);
  ribbon.position.y = 0.16;
  prop.add(ribbon);
  const floor = new Object3D();
  floor.name = FLOOR;
  floor.position.set(leftX, 0, leftZ);
  scene.add(floor);
  function evaluate(sample: StudioSample, controls: Controls, omitFloor = false): Anchors {
    body.position.set(controls.get('root-x') ?? 0, 1, controls.get('root-z') ?? 0);
    body.rotation.set(0, sample.heading, 0);
    left.position.set(leftX, footCentre, leftZ);
    right.position.set(0.18, footCentre + sample.freeFootLift, -0.04);
    hand.position.set(0.35, 0.38 + sample.armLift, 0.12);
    prop.position.set(sample.gripOffset, 0, 0);
    prop.rotation.set(0, 0, sample.ribbonAngle);
    scene.updateMatrixWorld(true);
    const anchors = new Map<string, Point3>([
      [anchorIds.planted, point(left.localToWorld(new Vector3(0, sole, 0)))],
      [anchorIds.hand, point(hand.getWorldPosition(new Vector3()))],
      [anchorIds.grip, point(prop.getWorldPosition(new Vector3()))],
    ]);
    if (!omitFloor) anchors.set(anchorIds.floor, point(floor.getWorldPosition(new Vector3())));
    return anchors;
  }
  const minY = (mesh: Mesh) => {
    const vertices = mesh.geometry.getAttribute('position');
    let y = Infinity;
    const vertex = new Vector3();
    for (let i = 0; i < vertices.count; i++)
      y = Math.min(y, vertex.fromBufferAttribute(vertices, i).applyMatrix4(mesh.matrixWorld).y);
    return y;
  };
  function geometry() {
    return {
      leftFloor: minY(left),
      rightFloor: minY(right),
      ribbonTip: point(prop.localToWorld(new Vector3(0, 0.32, 0))),
      heading: body.rotation.y,
      root: point(body.position),
    };
  }
  function dispose() {
    footGeometry.dispose();
    ribbonGeometry.dispose();
    material.dispose();
  }
  return { evaluate, geometry, dispose };
}
