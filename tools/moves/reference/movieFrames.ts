/** Presentation times from MP4/MOV sample tables or WebM video blocks, not a guessed 30 fps. */
type Box = { name: string; a: number; b: number };
const bad = () => new Error('Unsupported video frame index. Export a non-fragmented MP4 or WebM with one video track.');
function boxes(v: DataView, a: number, b: number): Box[] {
  const list: Box[] = [];
  while (a < b) {
    if (a + 8 > b) throw bad();
    let size = v.getUint32(a);
    const name = String.fromCharCode(...new Uint8Array(v.buffer, v.byteOffset + a + 4, 4));
    let header = 8;
    if (size === 1) {
      if (a + 16 > b) throw bad();
      size = Number(v.getBigUint64(a + 8));
      header = 16;
    }
    if (size === 0) size = b - a;
    if (size < header || a + size > b || !Number.isSafeInteger(size)) throw bad();
    list.push({ name, a: a + header, b: a + size });
    a += size;
  }
  return list;
}
function trackTimes(v: DataView, table: Box, scale: number) {
  const chunk = boxes(v, table.a, table.b);
  const run = (name: string) => {
    const box = chunk.find((x) => x.name === name);
    if (!box) return [];
    if (box.a + 8 > box.b) throw bad();
    const n = v.getUint32(box.a + 4);
    if (n > 12000 || box.a + 8 + n * 8 > box.b) throw bad();
    const rows: number[] = [];
    for (let i = box.a + 8; i < box.a + 8 + n * 8; i += 8) {
      const count = v.getUint32(i),
        value = name === 'ctts' && v.getUint8(box.a) === 1 ? v.getInt32(i + 4) : v.getUint32(i + 4);
      if (count > 12000 - rows.length) throw bad();
      for (let j = 0; j < count; j++) rows.push(value);
    }
    return rows;
  };
  const d = run('stts'),
    c = run('ctts');
  if (!scale || !d.length || (c.length && c.length !== d.length)) throw bad();
  let cursor = 0;
  return d
    .map((delta, i) => {
      const t = (cursor + (c[i] ?? 0)) / scale;
      cursor += delta;
      return t;
    })
    .sort((a, b) => a - b);
}
function mp4(v: DataView) {
  const root = boxes(v, 0, v.byteLength);
  const moov = root.find((b) => b.name === 'moov');
  if (!moov || root.some((b) => b.name === 'moof')) throw bad();
  const kids = (b: Box, n: string) => boxes(v, b.a, b.b).filter((x) => x.name === n);
  const need = (b: Box, n: string) => {
    const x = kids(b, n)[0];
    if (!x) throw bad();
    return x;
  };
  const timescale = (b: Box) => v.getUint32(b.a + (v.getUint8(b.a) === 1 ? 20 : 12));
  const candidates = kids(moov, 'trak').filter((trak) => {
    const handler = need(need(trak, 'mdia'), 'hdlr');
    return v.getUint32(handler.a + 8) === 0x76696465;
  });
  if (candidates.length !== 1) throw bad();
  const track = candidates[0],
    media = need(track, 'mdia'),
    scale = timescale(need(media, 'mdhd'));
  const times = trackTimes(v, need(need(media, 'minf'), 'stbl'), scale);
  const edits = kids(track, 'edts')[0];
  if (!edits) return times;
  const e = need(edits, 'elst'),
    long = v.getUint8(e.a) === 1,
    n = v.getUint32(e.a + 4),
    stride = long ? 20 : 12;
  if (n < 1 || n > 2 || e.a + 8 + n * stride > e.b) throw bad();
  let shift = 0;
  for (let i = 0; i < n; i++) {
    const p = e.a + 8 + i * stride;
    const duration = long ? Number(v.getBigUint64(p)) : v.getUint32(p);
    const start = long ? Number(v.getBigInt64(p + 8)) : v.getInt32(p + 4);
    if (v.getInt32(p + stride - 4) !== 65536) throw bad();
    if (start === -1 && i === 0 && n === 2) {
      shift = duration / timescale(need(moov, 'mvhd'));
      continue;
    }
    if (start < 0 || i !== n - 1) throw bad();
    const end = start / scale + duration / timescale(need(moov, 'mvhd'));
    return times
      .filter((t) => t >= start / scale - 1e-7 && (!duration || t < end - 1e-7))
      .map((t) => t - start / scale + shift);
  }
  throw bad();
}
function webm(v: DataView) {
  const vint = (a: number, id = false) => {
    if (a >= v.byteLength) throw bad();
    const first = v.getUint8(a);
    if (!first) throw bad();
    let k = 1,
      flag = 128;
    while (!(flag & first)) {
      k++;
      flag >>= 1;
    }
    if (k > 8 || a + k > v.byteLength) throw bad();
    let value = id ? first : first & (flag - 1),
      unknown = !id && value === flag - 1;
    for (let n = 1; n < k; n++) {
      const x = v.getUint8(a + n);
      value = value * 256 + x;
      unknown &&= x === 255;
    }
    return { value: unknown ? Infinity : value, len: k };
  };
  // Unknown-sized live Clusters finish when the next Segment-level element begins.
  // Walk EBML child headers; never search for the Cluster byte sequence inside compressed frame payloads.
  const cluster = 0x1f43b675,
    segment = 0x18538067;
  const siblings = new Set([
    cluster,
    0x114d9b74,
    0x1549a966,
    0x1654ae6b,
    0x1c53bb6b,
    0x1941a469,
    0x1043a770,
    0x1254c367,
  ]);
  const clusterEnd = (start: number, limit: number) => {
    let p = start;
    while (p < limit) {
      const key = vint(p, true);
      if (siblings.has(key.value)) return p;
      const n = vint(p + key.len),
        end = p + key.len + n.len + n.value;
      if (!Number.isSafeInteger(end) || end > limit) throw bad();
      p = end;
    }
    return limit;
  };
  const elements = (a: number, b: number): { id: number; a: number; b: number }[] => {
    const out = [];
    while (a < b) {
      const key = vint(a, true),
        size = vint(a + key.len),
        start = a + key.len + size.len,
        end =
          size.value !== Infinity
            ? start + size.value
            : key.value === cluster
              ? clusterEnd(start, b)
              : key.value === segment
                ? b
                : NaN;
      if (end > b || !Number.isSafeInteger(end) || end <= a) throw bad();
      out.push({ id: key.value, a: start, b: end });
      a = end;
    }
    return out;
  };
  const uint = (a: number, b: number) => {
    if (b - a > 8) throw bad();
    let n = 0;
    for (; a < b; a++) n = n * 256 + v.getUint8(a);
    return n;
  };
  const seg = elements(0, v.byteLength).find((e) => e.id === 0x18538067);
  if (!seg) throw bad();
  const es = elements(seg.a, seg.b);
  let scale = 1000000;
  const info = es.find((e) => e.id === 0x1549a966);
  if (info) {
    const t = elements(info.a, info.b).find((e) => e.id === 0x2ad7b1);
    if (t) scale = uint(t.a, t.b);
  }
  const tr = es.find((e) => e.id === 0x1654ae6b);
  if (!tr) throw bad();
  const tracks = elements(tr.a, tr.b)
    .filter((e) => e.id === 0xae)
    .flatMap((e) => {
      const f = elements(e.a, e.b),
        kind = f.find((x) => x.id === 0x83),
        no = f.find((x) => x.id === 0xd7);
      return kind && no && uint(kind.a, kind.b) === 1 ? [uint(no.a, no.b)] : [];
    });
  if (tracks.length !== 1) throw bad();
  const times: number[] = [];
  for (const c of es.filter((e) => e.id === 0x1f43b675)) {
    const ch = elements(c.a, c.b),
      base = ch.find((x) => x.id === 0xe7);
    if (!base) throw bad();
    const blocks = ch.flatMap((e) =>
      e.id === 0xa3 ? [e] : e.id === 0xa0 ? elements(e.a, e.b).filter((x) => x.id === 0xa1) : []
    );
    for (const block of blocks) {
      const track = vint(block.a),
        p = block.a + track.len;
      if (track.value !== tracks[0]) continue;
      if (p + 3 > block.b || v.getUint8(p + 2) & 6 || times.length >= 12000) throw bad();
      times.push(((uint(base.a, base.b) + v.getInt16(p)) * scale) / 1e9);
    }
  }
  return times.sort((a, b) => a - b);
}
export function videoTimes(bytes: ArrayBuffer, mime: string): number[] {
  const view = new DataView(bytes);
  const times = mime === 'video/webm' ? webm(view) : mp4(view);
  if (!times.length || times.some((t, i) => !Number.isFinite(t) || t < -1e-6 || (i > 0 && t <= times[i - 1])))
    throw bad();
  return times.map((t) => Math.max(0, t));
}
export function frameAt(starts: readonly number[], seconds: number): number {
  let lo = 0,
    hi = starts.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (starts[mid] <= seconds + 1e-7) lo = mid + 1;
    else hi = mid;
  }
  return Math.max(0, lo - 1);
}

/** Until a move has a duration, its attached clip has an independent preview frame.
 * Once there is a real timeline, the normalized move clock is authoritative again. */
export function referenceIndex(
  starts: readonly number[],
  clipDuration: number,
  moveSeconds: number,
  moveDuration: number,
  preview: number
): number {
  if (moveDuration > 0) return frameAt(starts, (moveSeconds / moveDuration) * clipDuration);
  return Math.max(0, Math.min(starts.length - 1, preview));
}
