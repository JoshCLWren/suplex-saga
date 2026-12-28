// Pure pose and keyframe maths for the Move editor: no DOM, no three.js.
// A pose is {root: {pos: [x,y,z], quat: [x,y,z,w]}, bones: {name: [x,y,z,w]}} in the rig's own local space.
// A pair is {A: pose, B: pose}. A draft is {id, fps, length, keys: [{frame, pair}]}.

export function normalize(q) {
  const n = Math.hypot(q[0], q[1], q[2], q[3]) || 1;
  return [q[0] / n, q[1] / n, q[2] / n, q[3] / n];
}

export function multiply(a, b) {
  const [ax, ay, az, aw] = a;
  const [bx, by, bz, bw] = b;
  return [
    aw * bx + ax * bw + ay * bz - az * by,
    aw * by - ax * bz + ay * bw + az * bx,
    aw * bz + ax * by - ay * bx + az * bw,
    aw * bw - ax * bx - ay * by - az * bz,
  ];
}

export function axisAngle([x, y, z], angle) {
  const half = angle / 2;
  const s = Math.sin(half);
  return [x * s, y * s, z * s, Math.cos(half)];
}

export function slerp(a, b, t) {
  let [bx, by, bz, bw] = b;
  let dot = a[0] * bx + a[1] * by + a[2] * bz + a[3] * bw;
  if (dot < 0) {
    bx = -bx;
    by = -by;
    bz = -bz;
    bw = -bw;
    dot = -dot;
  }
  if (dot > 0.9995) {
    return normalize([a[0] + (bx - a[0]) * t, a[1] + (by - a[1]) * t, a[2] + (bz - a[2]) * t, a[3] + (bw - a[3]) * t]);
  }
  const theta = Math.acos(Math.min(1, dot));
  const sin = Math.sin(theta);
  const wa = Math.sin((1 - t) * theta) / sin;
  const wb = Math.sin(t * theta) / sin;
  return [a[0] * wa + bx * wb, a[1] * wa + by * wb, a[2] * wa + bz * wb, a[3] * wa + bw * wb];
}

function lerp3(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

export function copyPose(pose) {
  const bones = {};
  for (const [name, q] of Object.entries(pose.bones)) bones[name] = q.slice();
  return { root: { pos: pose.root.pos.slice(), quat: pose.root.quat.slice() }, bones };
}

export function copyPair(pair) {
  return { A: copyPose(pair.A), B: copyPose(pair.B) };
}

export function lerpPose(a, b, t) {
  const bones = {};
  for (const name of Object.keys(a.bones)) {
    bones[name] = slerp(a.bones[name], b.bones[name] ?? a.bones[name], t);
  }
  return {
    root: { pos: lerp3(a.root.pos, b.root.pos, t), quat: slerp(a.root.quat, b.root.quat, t) },
    bones,
  };
}

export function lerpPair(a, b, t) {
  return { A: lerpPose(a.A, b.A, t), B: lerpPose(a.B, b.B, t) };
}

export function createDraft(id) {
  return { id, fps: 30, length: 30, keys: [] };
}

export function keyAt(draft, frame) {
  return draft.keys.findIndex((key) => key.frame === frame);
}

/** The pose pair at a frame: the exact key, or a slerp between the keys around it, clamped at the ends. */
export function pairAt(draft, frame) {
  const keys = draft.keys;
  if (!keys.length) return null;
  if (frame <= keys[0].frame) return copyPair(keys[0].pair);
  const last = keys[keys.length - 1];
  if (frame >= last.frame) return copyPair(last.pair);
  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i];
    const b = keys[i + 1];
    if (a.frame <= frame && frame <= b.frame) {
      return lerpPair(a.pair, b.pair, (frame - a.frame) / (b.frame - a.frame));
    }
  }
  return copyPair(last.pair);
}

export function putKey(draft, frame, pair) {
  frame = Math.round(frame);
  const index = keyAt(draft, frame);
  if (index >= 0) draft.keys[index].pair = copyPair(pair);
  else {
    draft.keys.push({ frame, pair: copyPair(pair) });
    draft.keys.sort((a, b) => a.frame - b.frame);
  }
  if (frame > draft.length) draft.length = frame;
  return frame;
}

export function dropKey(draft, frame) {
  const index = keyAt(draft, frame);
  if (index >= 0) draft.keys.splice(index, 1);
}

/** Moves a key to a new time. Lands on the frame asked for; a key already there is overwritten. */
export function retimeKey(draft, from, to) {
  to = Math.max(0, Math.round(to));
  if (to === from) return from;
  const index = keyAt(draft, from);
  if (index < 0) return from;
  const pair = draft.keys[index].pair;
  draft.keys.splice(index, 1);
  putKey(draft, to, pair);
  return to;
}

export function setLength(draft, length) {
  draft.length = Math.max(0, Math.round(length));
}

/** Sample a move (an array of {frame, pair}) at any frame, using the same interpolation as the draft. */
export function sampleKeys(keys, frame) {
  const draft = { keys };
  return pairAt(draft, frame);
}

/** Copies the part of another move between from and to to start at `at` in this draft. */
export function borrow(draft, sourceKeys, from, to, at) {
  if (!sourceKeys.length || to <= from) return 0;
  const inside = sourceKeys.map((key) => key.frame).filter((f) => f > from && f < to);
  const frames = [from, ...inside, to];
  const offset = at - from;
  for (const frame of frames) {
    putKey(draft, frame + offset, sampleKeys(sourceKeys, frame));
  }
  return frames.length;
}

export function parseFrames(spec) {
  const frames = new Set();
  for (const key of spec.keys ?? []) frames.add(key.frame);
  return [...frames].sort((a, b) => a - b);
}

export function camel(id) {
  return id
    .split(/[^a-zA-Z0-9]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('');
}

const round = (v, places) => Number(v.toFixed(places));

/** glTF (Y up) -> Blender (Z up): the export rotates the ring +90 degrees about X. */
export function toBlenderPos([x, y, z]) {
  return [round(x, 4), round(-z, 4), round(y, 4)];
}

export function toBlenderQuat([x, y, z, w]) {
  return [round(x, 5), round(-z, 5), round(y, 5), round(w, 5)];
}

/** Builds the sheet file the pose family builder consumes from world-space poses the stage measured. */
export function sheetFromWorld(draft, worldKeys) {
  return {
    move: draft.id,
    family: 'pose',
    sheet: `docs/moves/${draft.id}.md`,
    rules: `moves/${draft.id}.rules.json`,
    actions: { A: `${camel(draft.id)}_A`, B: `${camel(draft.id)}_B` },
    comment: 'Posed in the Move editor.',
    fps: draft.fps,
    keys: worldKeys.map((key) => ({
      frame: key.frame,
      A: { root: key.A.root, rot: key.A.rot, bones: key.A.bones },
      B: { root: key.B.root, rot: key.B.rot, bones: key.B.bones },
    })),
  };
}
