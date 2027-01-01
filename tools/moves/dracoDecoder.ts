/**
 * Headless, in-process Draco decoding for offline tools (#1016). It reuses the decoder the game already ships
 * (`assets/3d/draco/draco_decoder.js`) and the attribute glue of three's own DRACOWorker (MIT), without Web Workers,
 * fetch, a browser or a network. Offline tools only: nothing here is imported by the game, the editor or a bundle.
 */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import * as THREE from 'three';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';

/** Relative to the repository root, like every other path these tools read (`docs/move-physical-check.md`). */
export const DRACO_DECODER_PATH = 'assets/3d/draco/draco_decoder.js';

interface Attribute {
  num_components(): number;
}
interface Status {
  ok(): boolean;
  error_msg(): string;
}
interface Geometry {
  ptr: number;
  num_points(): number;
  num_faces(): number;
}
interface Decoder {
  GetEncodedGeometryType(data: Int8Array): number;
  DecodeArrayToMesh(data: Int8Array, length: number, into: Geometry): Status;
  GetAttributeByUniqueId(geometry: Geometry, id: number): Attribute;
  GetAttributeDataArrayForAllPoints(g: Geometry, a: Attribute, type: number, bytes: number, ptr: number): boolean;
  GetTrianglesUInt32Array(g: Geometry, bytes: number, ptr: number): boolean;
}
interface Draco {
  TRIANGULAR_MESH: number;
  Decoder: new () => Decoder;
  Mesh: new () => Geometry;
  HEAPF32: { buffer: ArrayBuffer };
  _malloc(bytes: number): number;
  _free(ptr: number): void;
  destroy(object: unknown): void;
  [type: string]: unknown;
}
type Module = (config: { onModuleLoaded: (draco: Draco) => void }) => unknown;
type ArrayType =
  | typeof Float32Array
  | typeof Int8Array
  | typeof Int16Array
  | typeof Int32Array
  | typeof Uint8Array
  | typeof Uint16Array
  | typeof Uint32Array;

const ARRAYS: Record<string, { type: ArrayType; draco: string }> = {
  Float32Array: { type: Float32Array, draco: 'DT_FLOAT32' },
  Int8Array: { type: Int8Array, draco: 'DT_INT8' },
  Int16Array: { type: Int16Array, draco: 'DT_INT16' },
  Int32Array: { type: Int32Array, draco: 'DT_INT32' },
  Uint8Array: { type: Uint8Array, draco: 'DT_UINT8' },
  Uint16Array: { type: Uint16Array, draco: 'DT_UINT16' },
  Uint32Array: { type: Uint32Array, draco: 'DT_UINT32' },
};

let pending: Promise<Draco> | undefined;
/** The decoder module, loaded once. Rejects (and is retried) when the file is missing: there is no fallback decoder. */
function decoder(): Promise<Draco> {
  pending ??= new Promise<Draco>((done, fail) => {
    try {
      // The shipped file is CommonJS, but the repository is `type: module`, so evaluate it as CommonJS explicitly.
      const file = resolve(DRACO_DECODER_PATH);
      const cjs = { exports: {} as unknown };
      new Function('module', 'exports', 'require', '__filename', '__dirname', readFileSync(file, 'utf8'))(
        cjs,
        cjs.exports,
        createRequire(file),
        file,
        dirname(file)
      );
      const load = cjs.exports as Module;
      load({ onModuleLoaded: (draco) => done(draco) });
    } catch (error) {
      fail(new Error(`Draco decoder unavailable at ${DRACO_DECODER_PATH}: ${String(error)}`));
    }
  });
  pending.catch(() => (pending = undefined));
  return pending;
}

/** Same attribute/index extraction as three's DRACOWorker, for glTF's unique attribute ids. */
function decodeMesh(
  draco: Draco,
  data: Int8Array,
  ids: Record<string, number>,
  types: Record<string, string>
): THREE.BufferGeometry {
  const decode = new draco.Decoder();
  const mesh = new draco.Mesh();
  try {
    if (decode.GetEncodedGeometryType(data) !== draco.TRIANGULAR_MESH)
      throw new Error('Draco data is not a triangle mesh');
    const status = decode.DecodeArrayToMesh(data, data.byteLength, mesh);
    if (!status.ok() || mesh.ptr === 0) throw new Error(`Draco decoding failed: ${status.error_msg()}`);
    const geometry = new THREE.BufferGeometry();
    for (const name of Object.keys(ids)) {
      const kind = ARRAYS[types[name]];
      if (!kind) throw new Error(`Unsupported Draco attribute type ${types[name]} for ${name}`);
      const attribute = decode.GetAttributeByUniqueId(mesh, ids[name]);
      const components = attribute.num_components();
      const values = mesh.num_points() * components;
      const bytes = values * kind.type.BYTES_PER_ELEMENT;
      const ptr = draco._malloc(bytes);
      try {
        const dataType = draco[kind.draco];
        if (
          typeof dataType !== 'number' ||
          !decode.GetAttributeDataArrayForAllPoints(mesh, attribute, dataType, bytes, ptr)
        )
          throw new Error(`Draco attribute ${name} could not be read`);
        geometry.setAttribute(
          name,
          new THREE.BufferAttribute(new kind.type(draco.HEAPF32.buffer, ptr, values).slice(), components)
        );
      } finally {
        draco._free(ptr);
      }
    }
    const bytes = mesh.num_faces() * 3 * 4;
    const ptr = draco._malloc(bytes);
    try {
      if (!decode.GetTrianglesUInt32Array(mesh, bytes, ptr))
        throw new Error('Draco triangle indices could not be read');
      geometry.setIndex(
        new THREE.BufferAttribute(new Uint32Array(draco.HEAPF32.buffer, ptr, mesh.num_faces() * 3).slice(), 1)
      );
    } finally {
      draco._free(ptr);
    }
    return geometry;
  } finally {
    draco.destroy(mesh);
    draco.destroy(decode);
  }
}

/** A GLTFLoader-compatible Draco decoder that runs in this process. Extends DRACOLoader only for its type. */
export class HeadlessDracoLoader extends DRACOLoader {
  override preload(): this {
    void decoder().catch(() => undefined);
    return this;
  }
  decodeDracoFile(
    buffer: ArrayBuffer,
    callback?: (geometry: THREE.BufferGeometry) => void,
    attributeIDs?: Record<string, number>,
    attributeTypes?: Record<string, string>,
    _colorSpace?: string,
    onError?: (error: unknown) => void
  ): Promise<void> {
    return decoder()
      .then((draco) => {
        if (!attributeIDs || !attributeTypes) throw new Error('Headless Draco decoding needs glTF attribute ids');
        callback?.(decodeMesh(draco, new Int8Array(buffer), attributeIDs, attributeTypes));
      })
      .catch((error: unknown) => {
        if (!onError) throw error;
        onError(error);
      });
  }
  dispose(): this {
    return this;
  }
}
