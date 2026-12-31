// Decode only the alpha samples of our noninterlaced RGBA8 lossless gym PNGs.
// PNG filters predict from the same channel of left/up pixels; no image-library dependency.
import { inflateSync } from 'node:zlib';

function paeth(a: number, b: number, c: number): number {
  const p = a + b - c;
  const da = Math.abs(p - a),
    db = Math.abs(p - b),
    dc = Math.abs(p - c);
  return da <= db && da <= dc ? a : db <= dc ? b : c;
}

export function opaquePngPixels(bytes: Buffer, x: number, y: number, w: number, h: number): number {
  if (bytes.subarray(1, 4).toString() !== 'PNG' || bytes[24] !== 8 || bytes[25] !== 6 || bytes[28] !== 0)
    throw Error('Expected noninterlaced RGBA8 PNG.');
  const width = bytes.readUInt32BE(16),
    height = bytes.readUInt32BE(20);
  if (x < 0 || y < 0 || x + w > width || y + h > height) throw Error('PNG cell outside image.');
  const chunks: Buffer[] = [];
  for (let p = 8; p + 12 <= bytes.length;) {
    const length = bytes.readUInt32BE(p);
    if (p + 12 + length > bytes.length) throw Error('Truncated PNG chunk.');
    if (bytes.toString('ascii', p + 4, p + 8) === 'IDAT') chunks.push(bytes.subarray(p + 8, p + 8 + length));
    p += length + 12;
  }
  const raw = inflateSync(Buffer.concat(chunks));
  const stride = width * 4 + 1;
  if (raw.length !== stride * height) throw Error('Invalid PNG scanline length.');
  let previous = new Uint8Array(width),
    current = new Uint8Array(width),
    opaque = 0;
  for (let row = 0; row < y + h; row++) {
    const offset = row * stride;
    const filter = raw[offset];
    if (filter > 4) throw Error('Unsupported PNG filter.');
    for (let col = 0; col < width; col++) {
      const left = col ? current[col - 1] : 0,
        above = previous[col],
        corner = col ? previous[col - 1] : 0;
      const prediction =
        filter === 0
          ? 0
          : filter === 1
            ? left
            : filter === 2
              ? above
              : filter === 3
                ? Math.floor((left + above) / 2)
                : paeth(left, above, corner);
      current[col] = (raw[offset + 1 + col * 4 + 3] + prediction) & 0xff;
      if (row >= y && col >= x && col < x + w && current[col] > 0) opaque++;
    }
    [previous, current] = [current, previous];
  }
  return opaque;
}
