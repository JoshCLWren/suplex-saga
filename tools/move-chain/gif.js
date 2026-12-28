// Minimal GIF89a decoder for the clips in docs/evidence/blender: plain,
// non-interlaced GIFs with per-frame delays and transparency.
const u16 = (bytes, at) => bytes[at] | (bytes[at + 1] << 8);

function skipBlocks(bytes, at) {
  for (;;) {
    const size = bytes[at++];
    if (!size) return at;
    at += size;
  }
}

function lzw(bytes, at, minimum, pixelCount, palette, transparent, out, stride, left, top) {
  const clear = 1 << minimum;
  const eoi = clear + 1;
  const prefix = new Int32Array(4096);
  const suffix = new Uint8Array(4096);
  const first = new Uint8Array(4096);
  const stack = new Uint8Array(4096);
  for (let i = 0; i < clear; i++) suffix[i] = first[i] = i;
  let codeSize = minimum + 1;
  let mask = (1 << codeSize) - 1;
  let next = clear + 2;
  let previous = -1;
  let bits = 0;
  let acc = 0;
  let written = 0;
  let block = 0;
  const readByte = () => {
    if (block <= 0) {
      block = bytes[at++];
      if (!block) return -1;
    }
    block--;
    return bytes[at++];
  };
  const emit = (value) => {
    if (value === transparent) return;
    const x = left + (written % stride);
    const y = top + Math.floor(written / stride);
    const i = (y * out.width + x) * 4;
    out.data[i] = palette[value * 3];
    out.data[i + 1] = palette[value * 3 + 1];
    out.data[i + 2] = palette[value * 3 + 2];
    out.data[i + 3] = 255;
  };
  while (written < pixelCount) {
    while (bits < codeSize) {
      const byte = readByte();
      if (byte < 0) return at;
      acc |= byte << bits;
      bits += 8;
    }
    const code = acc & mask;
    acc >>>= codeSize;
    bits -= codeSize;
    if (code === clear) {
      codeSize = minimum + 1;
      mask = (1 << codeSize) - 1;
      next = clear + 2;
      previous = -1;
      continue;
    }
    if (code === eoi) break;
    let current = code;
    let size = 0;
    if (code >= next && previous !== -1) {
      stack[size++] = first[previous];
      current = previous;
    }
    while (current >= clear) {
      stack[size++] = suffix[current];
      current = prefix[current];
    }
    stack[size++] = current;
    if (previous !== -1) {
      prefix[next] = previous;
      suffix[next] = stack[size - 1];
      first[next] = stack[size - 1];
      next++;
      if (next === 1 << codeSize && codeSize < 12) {
        codeSize++;
        mask = (1 << codeSize) - 1;
      }
    }
    previous = code;
    while (size--) {
      emit(stack[size]);
      written++;
    }
  }
  at += block;
  for (;;) {
    const size = bytes[at++];
    if (!size) return at;
    at += size;
  }
}

export function gifFrameCount(bytes) {
  if (String.fromCharCode(...bytes.subarray(0, 3)) !== 'GIF') throw new Error('Expected GIF data.');
  let at = 13;
  if (bytes[10] & 128) at += 3 * (2 << (bytes[10] & 7));
  let count = 0;
  while (at < bytes.length) {
    const tag = bytes[at++];
    if (tag === 0x3b) break;
    if (tag === 0x21) {
      at++;
      at = skipBlocks(bytes, at);
    } else if (tag === 0x2c) {
      const packed = bytes[at + 8];
      at += 9;
      if (packed & 128) at += 3 * (2 << (packed & 7));
      at = skipBlocks(bytes, at + 1);
      count++;
    } else {
      throw new Error('Invalid GIF block.');
    }
  }
  return count;
}

function shrink(data, width, height, maxWidth) {
  if (!maxWidth || maxWidth >= width || typeof document === 'undefined') return { data, width, height };
  const scale = maxWidth / width;
  const w = Math.round(width * scale);
  const h = Math.round(height * scale);
  const source = document.createElement('canvas');
  source.width = width;
  source.height = height;
  source.getContext('2d').putImageData(new ImageData(data, width, height), 0, 0);
  const target = document.createElement('canvas');
  target.width = w;
  target.height = h;
  const context = target.getContext('2d');
  context.drawImage(source, 0, 0, w, h);
  return { data: context.getImageData(0, 0, w, h).data, width: w, height: h };
}

export function decodeGif(bytes, { from = 0, to = Infinity, maxWidth = 0 } = {}) {
  if (String.fromCharCode(...bytes.subarray(0, 3)) !== 'GIF') throw new Error('Expected GIF data.');
  const width = u16(bytes, 6);
  const height = u16(bytes, 8);
  let at = 13;
  let global = null;
  if (bytes[10] & 128) {
    const size = 3 * (2 << (bytes[10] & 7));
    global = bytes.subarray(at, at + size);
    at += size;
  }
  const canvas = { width, height, data: new Uint8ClampedArray(width * height * 4) };
  const frames = [];
  let index = 0;
  let delay = 100;
  let disposal = 0;
  let transparent = -1;
  let restore = null;
  let rect = null;
  const clear = (r) => {
    for (let y = Math.max(0, r.y); y < Math.min(height, r.y + r.h); y++)
      for (let x = Math.max(0, r.x); x < Math.min(width, r.x + r.w); x++) {
        const i = (y * width + x) * 4;
        canvas.data[i] = canvas.data[i + 1] = canvas.data[i + 2] = canvas.data[i + 3] = 0;
      }
  };
  while (at < bytes.length) {
    const tag = bytes[at++];
    if (tag === 0x3b) break;
    if (tag === 0x21) {
      const label = bytes[at++];
      if (label === 0xf9) {
        const packed = bytes[at + 1];
        delay = Math.max(10, (bytes[at + 2] | (bytes[at + 3] << 8)) * 10);
        transparent = packed & 1 ? bytes[at + 4] : -1;
        disposal = (packed >> 2) & 7;
        at = skipBlocks(bytes, at);
      } else {
        at = skipBlocks(bytes, at);
      }
      continue;
    }
    if (tag !== 0x2c) throw new Error('Invalid GIF block.');
    if (disposal === 2 && rect) clear(rect);
    if (disposal === 3 && restore) canvas.data.set(restore);
    const left = u16(bytes, at);
    const top = u16(bytes, at + 2);
    const w = u16(bytes, at + 4);
    const h = u16(bytes, at + 6);
    const packed = bytes[at + 8];
    at += 9;
    let palette = global;
    if (packed & 128) {
      const size = 3 * (2 << (packed & 7));
      palette = bytes.subarray(at, at + size);
      at += size;
    }
    if (disposal === 3) restore = canvas.data.slice();
    const frame = { width, height, data: canvas.data.slice() };
    at = lzw(bytes, at + 1, bytes[at], w * h, palette, transparent, frame, w, left, top);
    canvas.data = frame.data;
    if (index >= from && index <= to) frames.push({ delay, ...shrink(frame.data, width, height, maxWidth) });
    index++;
    rect = { x: left, y: top, w, h };
    disposal = 0;
    transparent = -1;
    delay = 100;
  }
  return { width, height, frames };
}
