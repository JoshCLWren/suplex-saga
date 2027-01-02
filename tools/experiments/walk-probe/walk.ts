import { AnimationMixer, LoopOnce, Vector3 } from 'three';
import { BVHLoader } from 'three/examples/jsm/loaders/BVHLoader.js';
import type { Dir, Limb, Pose } from '../../../src/scenes/three/poses';

export interface WalkFrame {
  seconds: number;
  forward: number;
  right: number;
  pose: Pose;
}

/** Ajian FORMAT.md: centimetres, +Z forward, +X right. Preserve the sheet poser's own vertical grounding. */
export function walkFrames(text: string): WalkFrame[] {
  const [header, body] = text.trim().split(/Frame Time:\s*[\d.e+-]+\s*\r?\n/i);
  const count = Number(header.match(/Frames:\s*(\d+)/)?.[1]);
  const width = Array.from(header.matchAll(/CHANNELS\s+(\d+)/g), (m) => Number(m[1])).reduce((a, b) => a + b, 0);
  const lines = body?.trim().split(/\r?\n/);
  if (!header.startsWith('HIERARCHY') || !lines || lines.length !== count || count < 2 || !width)
    throw Error('Invalid BVH frame table');
  for (const line of lines) {
    const values = line.trim().split(/\s+/).map(Number);
    if (values.length !== width || !values.every(Number.isFinite)) throw Error('Invalid BVH channels');
  }
  const { skeleton, clip } = new BVHLoader().parse(text);
  const root = skeleton.bones[0];
  if (root.name !== 'hips' || !Number.isFinite(clip.duration) || clip.duration <= 0)
    throw Error('Expected timed hips clip');
  const mixer = new AnimationMixer(root);
  const action = mixer.clipAction(clip).setLoop(LoopOnce, 1);
  action.clampWhenFinished = true;
  action.play();
  const at = (name: string) => {
    const bone = skeleton.getBoneByName(name);
    if (!bone) throw Error('Missing BVH joint ' + name);
    return bone.getWorldPosition(new Vector3());
  };
  const limb = (side: 'left' | 'right', part: 'Arm' | 'Leg'): Limb => {
    const a = at(side + 'Upper' + part),
      b = at(side + 'Lower' + part),
      c = at(side + (part === 'Arm' ? 'Hand' : 'Foot'));
    const dir = (v: Vector3): Dir => {
      if (!Number.isFinite(v.length()) || !v.length()) throw Error('Invalid segment ' + side + part);
      v.normalize();
      return [v.z, v.y, side === 'left' ? -v.x : v.x];
    };
    return [dir(b.clone().sub(a)), dir(c.sub(b))];
  };
  const origin = clip.tracks.find((t) => t.name === 'hips.position');
  if (!origin || origin.times.length !== count) throw Error('Missing hips track');
  return Array.from(origin.times, (seconds) => {
    mixer.setTime(seconds);
    root.updateMatrixWorld(true);
    const torso = at('neck').sub(at('hips'));
    if (!torso.length()) throw Error('Collapsed spine');
    return {
      seconds,
      forward: (root.position.z - origin.values[2]) / 100,
      right: (root.position.x - origin.values[0]) / 100,
      pose: {
        lean: (Math.atan2(torso.z, torso.y) * 180) / Math.PI,
        armL: limb('left', 'Arm'),
        armR: limb('right', 'Arm'),
        legL: limb('left', 'Leg'),
        legR: limb('right', 'Leg'),
      },
    };
  });
}
