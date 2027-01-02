/**
 * Native penetration screening for `pnpm move:solve`. The solver measures thousands of samples; this hands the
 * skinning, BVH build and triangle-pair search to a Rust process (tools/native/pen, `pnpm move:native` builds it) and
 * reads back the same per-region rows as `measurePenetration`. It is opt-in and only the solver uses it: the gate
 * stays the pure TypeScript reading, and every solved file is re-judged by that gate, never by this.
 * Node talks to the process over two FIFOs with blocking reads, so the calling code stays synchronous.
 */
import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import { closeSync, existsSync, mkdtempSync, openSync, readSync, rmSync, writeSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Matrix4, SkinnedMesh, type Mesh } from 'three';
import type { Vec } from '../../src/data/moveFile/vec';
import { REGIONS, staticMesh, triangleRegions } from './fastSkin';
import {
  PENETRATION_PAIR_BUDGET,
  PENETRATION_TOLERANCE_M,
  partRegions,
  type DeclaredContact,
  type PenetrationReading,
  type Region,
  type RegionPenetration,
} from './penetration';

export const NATIVE_BINARY = path.resolve('tools/native/pen/target/release/pen');
export const nativeAvailable = () => existsSync(NATIVE_BINARY);

class Server {
  private child: ChildProcess;
  private dir = mkdtempSync(path.join(tmpdir(), 'pen-'));
  private fin: number;
  private fout: number;
  /** Mesh lists already sent to the process, by slot. */
  readonly sent: (readonly Mesh[] | undefined)[] = [undefined, undefined];
  constructor() {
    const a = path.join(this.dir, 'in'),
      b = path.join(this.dir, 'out');
    execFileSync('mkfifo', [a, b]);
    this.child = spawn(NATIVE_BINARY, [a, b], { stdio: 'ignore' });
    this.child.unref();
    this.fin = openSync(a, 'w');
    this.fout = openSync(b, 'r');
    process.on('exit', () => this.close());
  }
  write(buf: Buffer): void {
    let at = 0;
    while (at < buf.length) at += writeSync(this.fin, buf, at, buf.length - at);
  }
  read(n: number): Buffer {
    const out = Buffer.alloc(n);
    let at = 0;
    while (at < n) {
      const got = readSync(this.fout, out, at, n - at, null);
      if (got === 0) throw Error('The native penetration process closed');
      at += got;
    }
    return out;
  }
  close(): void {
    try {
      this.child.kill();
      closeSync(this.fin);
      closeSync(this.fout);
      rmSync(this.dir, { recursive: true, force: true });
    } catch {
      /* already closed */
    }
  }
}
let server: Server | undefined;
const get = () => (server ??= new Server());
export function closeNative(): void {
  server?.close();
  server = undefined;
}

const f64 = (a: ArrayLike<number>) => Buffer.from(new Float64Array(a).buffer);
const u32 = (n: number) => {
  const b = Buffer.alloc(4);
  b.writeUInt32LE(n);
  return b;
};
const u64 = (n: number) => {
  const b = Buffer.alloc(8);
  b.writeBigUInt64LE(BigInt(n));
  return b;
};

function send(slot: 0 | 1, meshes: readonly Mesh[]): void {
  const s = get();
  const list = meshes.filter((m) => m.geometry.getAttribute('position'));
  const parts: Buffer[] = [Buffer.from([1, slot]), u32(list.length)];
  const regions: Buffer[] = [];
  for (const m of list) {
    const st = staticMesh(m);
    const nb = m instanceof SkinnedMesh && st.skinIndex ? m.skeleton.bones.length : 1;
    parts.push(u32(st.count), u32(st.corners.length), u32(nb), f64(st.base));
    parts.push(
      st.skinIndex ? Buffer.from(st.skinIndex.buffer) : Buffer.alloc(st.count * 8),
      st.skinWeight
        ? Buffer.from(st.skinWeight.buffer)
        : Buffer.from(new Float32Array(st.count * 4).map((_, i) => (i % 4 === 0 ? 1 : 0)).buffer),
      Buffer.from(st.corners.buffer)
    );
    regions.push(Buffer.from(triangleRegions(m)));
  }
  parts.push(Buffer.concat(regions));
  s.write(Buffer.concat(parts));
  if (s.read(1)[0] !== 1) throw Error('The native penetration process refused the mesh');
  s.sent[slot] = meshes;
}
function matrices(meshes: readonly Mesh[]): Buffer[] {
  return meshes
    .filter((m) => m.geometry.getAttribute('position'))
    .map((m) => {
      m.updateWorldMatrix(true, false);
      if (m instanceof SkinnedMesh && staticMesh(m).skinIndex) {
        const w = new Matrix4().multiplyMatrices(m.matrixWorld, m.bindMatrixInverse);
        const all = [...w.elements];
        m.skeleton.bones.forEach((b, i) => {
          const e = new Matrix4().multiplyMatrices(b.matrixWorld, m.skeleton.boneInverses[i]).elements;
          for (let k = 0; k < 16; k++) all.push(e[k]);
        });
        return f64(all);
      }
      return f64([...m.matrixWorld.elements, ...new Matrix4().elements]);
    });
}

/** Same result as `measurePenetration`/`measureFast` for two posed models, measured natively. Crossing counts can differ
 * by a few from the TypeScript reading where triangles touch exactly; depths and regions agree. */
export function measureNative(
  attacker: readonly Mesh[],
  defender: readonly Mesh[],
  declared: readonly DeclaredContact[],
  tolerance = PENETRATION_TOLERANCE_M,
  budget = PENETRATION_PAIR_BUDGET
): PenetrationReading {
  const s = get();
  if (s.sent[0] !== attacker) send(0, attacker);
  if (s.sent[1] !== defender) send(1, defender);
  s.write(
    Buffer.concat([Buffer.from([2]), u64(budget), f64([tolerance]), ...matrices(attacker), ...matrices(defender)])
  );
  const head = s.read(13);
  const status = head[0],
    tested = Number(head.readBigUInt64LE(1)),
    n = head.readUInt32LE(9);
  if (status === 2) return { status: 'unknown', reason: 'No finite triangles for one or both models' };
  const intended = new Map<string, string[]>();
  for (const c of declared) {
    const [mine, theirs] = c.role === 'attacker' ? [c.part, c.otherPart] : [c.otherPart, c.part];
    for (const ra of partRegions(mine))
      for (const rb of partRegions(theirs)) {
        const key = `${ra}|${rb}`;
        intended.set(key, [...(intended.get(key) ?? []), c.id]);
      }
  }
  const body = s.read(n * 67);
  const regions: RegionPenetration[] = [];
  for (let i = 0; i < n; i++) {
    const o = i * 67;
    const ra: Region | 'unskinned' = body[o] === 255 ? 'unskinned' : REGIONS[body[o]],
      rb: Region | 'unskinned' = body[o + 1] === 255 ? 'unskinned' : REGIONS[body[o + 1]];
    const at = (k: number): Vec => [
      body.readDoubleLE(o + k),
      body.readDoubleLE(o + k + 8),
      body.readDoubleLE(o + k + 16),
    ];
    regions.push({
      attacker: ra,
      defender: rb,
      declared: intended.get(`${ra}|${rb}`) ?? [],
      crossings: body.readUInt32LE(o + 2),
      penetrating: body.readUInt32LE(o + 6),
      depth: body.readDoubleLE(o + 10),
      ...(body[o + 18] ? { separation: at(19) } : {}),
      point: at(43),
    });
  }
  if (status === 1)
    return {
      status: 'unknown',
      reason: 'Triangle-pair budget exhausted; the intersections found are a lower bound',
      partial: regions,
    };
  return { status: 'measured', tested, regions };
}
export { PENETRATION_PAIR_BUDGET };
