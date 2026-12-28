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

const BLEND = 120;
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

export async function playClips(stage, clips, signal, onMove) {
  const prepared = await Promise.all(
    clips.map(async ({ id, clip }) => {
      const response = await fetch(new URL('../../' + clip, import.meta.url), { signal });
      if (!response.ok) throw new Error('Missing clip: ' + id);
      const bytes = new Uint8Array(await response.arrayBuffer());
      return { id, bytes, duration: gifDuration(bytes) };
    })
  );
  const urls = [];
  const images = [];
  let previous;
  try {
    for (let i = 0; i < prepared.length; i++) {
      signal.throwIfAborted();
      const item = prepared[i];
      const url = URL.createObjectURL(new Blob([item.bytes], { type: 'image/gif' }));
      urls.push(url);
      const image = new Image();
      image.alt = item.id.replaceAll('_', ' ');
      image.style.opacity = previous ? '0' : '1';
      image.src = url;
      images.push(image);
      stage.append(image);
      await image.decode();
      signal.throwIfAborted();
      onMove(i);
      if (previous) {
        // Start both opacity changes in the same paint.
        await new Promise(requestAnimationFrame);
        image.style.opacity = '1';
        previous.style.opacity = '0';
        await wait(BLEND, signal);
        previous.remove();
      }
      previous = image;
      // Start the next clip's crossfade in the final 120 ms of this one.
      const fadeIn = i ? BLEND : 0;
      const fadeOut = i < prepared.length - 1 ? BLEND : 0;
      await wait(Math.max(0, item.duration - fadeIn - fadeOut), signal);
    }
  } finally {
    images.forEach((image) => image.remove());
    urls.forEach((url) => URL.revokeObjectURL(url));
  }
}
