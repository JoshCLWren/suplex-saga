import { createHash } from 'node:crypto';
import * as THREE from 'three';
import { expect, test } from 'vitest';
import data from '../arenas/gym.json';
import jsonSchema from '../arenas/arena.schema.json';
import { arena } from '../src/data/arenaFile/arena';
import { readArena } from '../src/data/arenaFile/check';
import { toJsonSchema } from '../src/data/moveFile/schema';
import { buildRingScene } from '../tools/ring/render.entry';

const read = () => structuredClone(data);

test('the current gym is fully described by the generated schema and checked data', () => {
  expect(jsonSchema).toEqual({ $schema: 'https://json-schema.org/draft/2020-12/schema', ...toJsonSchema(arena.spec) });
  expect(readArena(data).ok).toBe(true);
  expect(readArena({ ...data, stray: 1 }).ok).toBe(false);
  expect(readArena({ ...data, camera: {} }).ok).toBe(false);
});

test('rejects dimension, rope order, pad, unsafe perspective and duplicate layer errors', () => {
  const bad = read();
  bad.model.platformDepth = 1;
  bad.model.ropeHeights.bottom = bad.model.ropeHeights.top;
  bad.model.padInset = bad.model.postX;
  bad.camera.matDistance = 1;
  bad.art.posts.key = bad.art.base.key;
  const result = readArena(bad);
  expect(result.ok).toBe(false);
  if (result.ok) throw Error('Expected invalid arena');
  for (const keyword of ['platform', 'ropeHeights', 'padInset', 'clip planes', 'unique'])
    expect(result.problems.join('\n')).toContain(keyword);
});

test('rejects invalid camera projection, decorative duplicates, and impossible material weave', () => {
  const bad = read();
  bad.view.matWidth = 0.001;
  bad.backdrop.boxes.push(bad.backdrop.boxes[0]);
  bad.materials.canvas.base.red = 0;
  bad.materials.canvas.threadSize = 3;
  const result = readArena(bad);
  expect(result.ok).toBe(false);
  if (result.ok) throw Error('Expected invalid arena');
  for (const keyword of ['perspective projection', 'fixture IDs', 'threadSize', 'weave'])
    expect(result.problems.join('\n')).toContain(keyword);
});

const hash = (a: ArrayBufferView) =>
  createHash('sha256')
    .update(Buffer.from(a.buffer, a.byteOffset, a.byteLength))
    .digest('hex');

// Baseline is the physical gym revision excluding only the two decorative wall panel fixtures.
// This is a regression fingerprint, not a second authored ring. Intended geometry revisions
// regenerate it only after actual visual review.
test('all 108 physical meshes, materials, texture bytes and 3 lights retain the physical gym revision', () => {
  const { scene, layers } = buildRingScene();
  const nodes = Object.entries(layers).flatMap(([layer, group]) =>
    group.children.map((n) => {
      if (
        !(n instanceof THREE.Mesh) ||
        !(n.geometry instanceof THREE.BufferGeometry) ||
        !(n.material instanceof THREE.MeshStandardMaterial)
      )
        throw Error('Unexpected ring mesh.');
      const g = n.geometry,
        m = n.material,
        tex = m.map;
      if (tex && (!(tex instanceof THREE.DataTexture) || !ArrayBuffer.isView(tex.image.data)))
        throw Error('Unexpected ring texture.');
      return {
        layer,
        pos: n.position.toArray(),
        quat: n.quaternion.toArray(),
        scale: n.scale.toArray(),
        cast: n.castShadow,
        receive: n.receiveShadow,
        g: g.type,
        index: g.index ? hash(g.index.array) : null,
        attrs: Object.fromEntries(
          Object.entries(g.attributes).map(([k, a]) => {
            if (!(a instanceof THREE.BufferAttribute)) throw Error('Unexpected ring buffer.');
            return [k, hash(a.array)];
          })
        ),
        mat: {
          color: m.color.getHex(),
          rough: m.roughness,
          metal: m.metalness,
          emissive: m.emissive.getHex(),
          emissiveIntensity: m.emissiveIntensity,
          map: tex
            ? {
                data: hash(tex.image.data),
                width: tex.image.width,
                height: tex.image.height,
                repeat: tex.repeat.toArray(),
                wrapS: tex.wrapS,
                wrapT: tex.wrapT,
                colorSpace: tex.colorSpace,
              }
            : null,
        },
      };
    })
  );
  const lights = scene.children
    .filter(
      (n): n is THREE.HemisphereLight | THREE.DirectionalLight =>
        n instanceof THREE.HemisphereLight || n instanceof THREE.DirectionalLight
    )
    .map((l) => ({
      type: l.type,
      color: l.color.getHex(),
      intensity: l.intensity,
      at: l.position.toArray(),
      ground: l instanceof THREE.HemisphereLight ? l.groundColor.getHex() : undefined,
      shadow:
        l instanceof THREE.DirectionalLight
          ? {
              cast: l.castShadow,
              map: l.shadow.mapSize.toArray(),
              bounds: [l.shadow.camera.left, l.shadow.camera.right, l.shadow.camera.top, l.shadow.camera.bottom],
              normalBias: l.shadow.normalBias,
            }
          : null,
    }));
  expect(nodes).toHaveLength(108);
  expect(lights).toHaveLength(3);
  expect(createHash('sha256').update(JSON.stringify({ nodes, lights })).digest('hex')).toBe(
    'aa9691558863a7c9fb4cc87b9d4d923bb9832728a1482585c1f0de3e87d4c946'
  );
});
