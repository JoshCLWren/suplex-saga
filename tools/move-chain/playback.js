import { decodeGif } from './gif.js';

// GIF delays are centiseconds in the Graphic Control Extension. Walk actual GIF
// blocks, not byte-pattern searches (compressed pixels may contain any byte).
export function gifDuration(bytes) {
  if (bytes.length < 13 || String.fromCharCode(...bytes.subarray(0, 3)) !== 'GIF') {
    throw new Error('Expected GIF data.');
  }
  let cursor = 13;
  if (bytes[10] & 128) cursor += 3 * (2 << (bytes[10] & 7));
  let delay = 100;
  let duration = 0;
  const skipBlocks = () => {
    while (cursor < bytes.length) {
      const size = bytes[cursor++];
      if (!size) return;
      cursor += size;
    }
    throw new Error('Truncated GIF.');
  };
  while (cursor < bytes.length) {
    const tag = bytes[cursor++];
    if (tag === 0x3b && duration) return duration;
    if (tag === 0x21) {
      const label = bytes[cursor++];
      if (label === 0xf9) {
        if (bytes[cursor] !== 4 || cursor + 5 >= bytes.length) throw new Error('Invalid GIF delay.');
        const centiseconds = bytes[cursor + 2] + bytes[cursor + 3] * 256;
        delay = centiseconds > 1 ? centiseconds * 10 : 100;
      }
      skipBlocks();
    } else if (tag === 0x2c) {
      if (cursor + 9 >= bytes.length) throw new Error('Truncated GIF image.');
      const packed = bytes[cursor + 8];
      cursor += 9;
      if (packed & 128) cursor += 3 * (2 << (packed & 7));
      cursor++; // LZW minimum code size
      skipBlocks();
      duration += delay;
      delay = 100;
    } else {
      throw new Error('Invalid GIF block.');
    }
  }
  throw new Error('GIF has no complete frames.');
}

const STAGE_WIDTH = 640;
const cache = new Map();

async function loadRange(clip, from, to, signal) {
  const key = clip + ':' + from + ':' + to;
  if (cache.has(key)) return cache.get(key);
  const response = await fetch(new URL('../../' + clip, import.meta.url), { signal });
  if (!response.ok) throw new Error('Missing clip: ' + clip);
  const bytes = new Uint8Array(await response.arrayBuffer());
  const gif = decodeGif(bytes, { from, to, maxWidth: STAGE_WIDTH });
  cache.set(key, gif);
  return gif;
}

function wait(ms, signal) {
  return new Promise((resolve, reject) => {
    signal.throwIfAborted();
    const aborted = () => {
      clearTimeout(timer);
      reject(signal.reason);
    };
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', aborted);
      resolve();
    }, ms);
    signal.addEventListener('abort', aborted, { once: true });
  });
}

export async function playPieces(canvas, pieces, signal, onPiece) {
  const context = canvas.getContext('2d');
  signal.throwIfAborted();
  const loaded = await Promise.all(
    pieces.map((piece) => loadRange(piece.clip, piece.frames[0], piece.frames[1], signal))
  );
  signal.throwIfAborted();
  for (let i = 0; i < pieces.length; i++) {
    signal.throwIfAborted();
    onPiece(i);
    const gif = loaded[i];
    if (canvas.width !== gif.frames[0].width || canvas.height !== gif.frames[0].height) {
      canvas.width = gif.frames[0].width;
      canvas.height = gif.frames[0].height;
    }
    context.imageSmoothingEnabled = false;
    for (const frame of gif.frames) {
      signal.throwIfAborted();
      context.putImageData(new ImageData(frame.data, frame.width, frame.height), 0, 0);
      await wait(frame.delay, signal);
    }
  }
}
