/**
 * Headless copy of a self-contained source GLB. Draco geometry is decoded in memory by the decoder the game ships
 * (`dracoDecoder.ts`); Meshopt and external buffers are refused. No renderer, texture decoding or asset writes.
 */
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { sourceQualityModel } from '../../src/data/sourceQualityModels';
import { Skeleton } from '../../src/scenes/three/fromFile/skeleton';
import { bindMatchProfile } from '../../src/scenes/three/fromFile/matchProfileCache';
import { measuredSize } from '../../src/scenes/three/fromFile/modelFit';
import { HeadlessDracoLoader } from './dracoDecoder';

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
function removeTextures(value: unknown): void {
  if (!record(value)) return;
  for (const [key, item] of Object.entries(value)) {
    if (key.endsWith('Texture')) delete value[key];
    else removeTextures(item);
  }
}
/** Preserve every binary accessor and node; only material texture references and image metadata are omitted. */
export function geometryGlb(source: Buffer): ArrayBuffer {
  if (
    source.length < 20 ||
    source.readUInt32LE(0) !== 0x46546c67 ||
    source.readUInt32LE(4) !== 2 ||
    source.readUInt32LE(8) !== source.length ||
    source.readUInt32LE(16) !== 0x4e4f534a
  )
    throw Error('Expected self-contained GLB v2');
  const length = source.readUInt32LE(12);
  if (length + 20 > source.length) throw Error('Invalid GLB JSON chunk');
  const doc: unknown = JSON.parse(source.subarray(20, 20 + length).toString());
  if (!record(doc)) throw Error('Invalid GLB document');
  if (Array.isArray(doc.extensionsUsed) && doc.extensionsUsed.some((x) => x === 'EXT_meshopt_compression'))
    throw Error('Meshopt geometry unavailable in this headless loader; no reference rig substituted');
  if (Array.isArray(doc.buffers) && doc.buffers.some((x) => record(x) && typeof x.uri === 'string'))
    throw Error('External geometry is unsupported');
  delete doc.images;
  delete doc.textures;
  delete doc.samplers;
  if (Array.isArray(doc.materials)) for (const material of doc.materials) removeTextures(material);
  const json = JSON.stringify(doc);
  const body = Buffer.from(json + ' '.repeat((4 - (Buffer.byteLength(json) % 4)) % 4));
  const rest = source.subarray(20 + length);
  const header = Buffer.from(source.subarray(0, 20));
  header.writeUInt32LE(20 + body.length + rest.length, 8);
  header.writeUInt32LE(body.length, 12);
  return Uint8Array.from(Buffer.concat([header, body, rest])).buffer;
}
/** Parses a source GLB exactly as stored: node transforms, skins, indices and weights are not rewritten. */
export async function parseGeometryGlb(source: Buffer): Promise<THREE.Group> {
  const loader = new GLTFLoader().setDRACOLoader(new HeadlessDracoLoader());
  return (await loader.parseAsync(geometryGlb(source), '')).scene;
}
const cache = new Map<string, Promise<{ root: THREE.Group; sha256: string }>>();
async function modelRoot(id: string) {
  const asset = sourceQualityModel(id);
  if (!asset) throw Error(`No source-quality model for ${id}`);
  const raw = readFileSync(asset.model);
  const sha256 = createHash('sha256').update(raw).digest('hex');
  const key = `${asset.model}:${sha256}`;
  let pending = cache.get(key);
  if (!pending) {
    pending = parseGeometryGlb(raw).then((root) => ({ root, sha256 }));
    cache.set(key, pending);
    pending.catch(() => cache.delete(key));
  }
  return pending;
}
export async function physicalModel(id: string) {
  const { root, sha256 } = await modelRoot(id);
  const copy = clone(root);
  const skeleton = new Skeleton(THREE, copy);
  const profile = bindMatchProfile(root, skeleton, THREE);
  const meshes: THREE.Mesh[] = [];
  copy.traverseVisible((node) => {
    if (node instanceof THREE.Mesh) meshes.push(node);
  });
  if (!meshes.length) throw Error(`No visible geometry for ${id}`);
  return { id, sha256, skeleton, meshes, profile, size: measuredSize(skeleton) };
}
export type PhysicalModel = Awaited<ReturnType<typeof physicalModel>>;
