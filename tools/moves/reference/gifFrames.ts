/** Decode each GIF image with the browser codec. Keep the compositor for offsets, transparency and disposal;
 * unlike a plain <img>, its clock can pause, scrub and step variable-delay frames. */
interface Frame {
  bytes: Uint8Array;
  x: number;
  y: number;
  w: number;
  h: number;
  disposal: number;
  delay: number;
  transparent: boolean;
}
export function gifParts(buffer: ArrayBuffer) {
  const bytes = new Uint8Array(buffer),
    u16 = (p: number) => bytes[p] + 256 * bytes[p + 1];
  const fail = () => new Error('Incomplete or unsupported reference GIF.');
  if (bytes.length < 14 || !['GIF89a', 'GIF87a'].includes(String.fromCharCode(...bytes.slice(0, 6)))) throw fail();
  const w = u16(6),
    h = u16(8),
    packed = bytes[10];
  if (!w || !h || w * h > 4096 * 2160) throw Error('GIF dimensions are too large.');
  const head = 13 + (packed & 128 ? 3 * (2 << (packed & 7)) : 0);
  const bg = bytes[11] * 3 + 13;
  const background =
    packed & 128 ? 'rgb(' + bytes[bg] + ',' + bytes[bg + 1] + ',' + bytes[bg + 2] + ')' : 'transparent';
  let p = head;
  const frames: Frame[] = [];
  let control = new Uint8Array(),
    delay = 0.1,
    disposal = 0,
    transparent = false;
  const blocks = (i: number) => {
    while (i < bytes.length) {
      const n = bytes[i++];
      if (!n) return i;
      i += n;
    }
    throw fail();
  };
  for (;;) {
    if (p >= bytes.length) throw fail();
    const type = bytes[p++];
    if (type === 0x3b) break;
    if (type === 0x21) {
      const label = bytes[p++],
        end = blocks(p);
      if (label === 0xf9) {
        if (bytes[p] !== 4) throw fail();
        control = bytes.slice(p - 2, end);
        delay = Math.max(0.01, u16(p + 2) / 100);
        disposal = (bytes[p + 1] >> 2) & 7;
        transparent = Boolean(bytes[p + 1] & 1);
      }
      p = end;
      continue;
    }
    if (type !== 0x2c || p + 9 > bytes.length) throw fail();
    const x = u16(p),
      y = u16(p + 2),
      fw = u16(p + 4),
      fh = u16(p + 6),
      flags = bytes[p + 8];
    if (!fw || !fh || x + fw > w || y + fh > h || frames.length >= 600) throw fail();
    const end = blocks(p + 9 + (flags & 128 ? 3 * (2 << (flags & 7)) : 0) + 1),
      prefix = bytes.slice(0, head);
    prefix[6] = fw & 255;
    prefix[7] = fw >> 8;
    prefix[8] = fh & 255;
    prefix[9] = fh >> 8;
    const image = bytes.slice(p - 1, end);
    image.fill(0, 1, 5);
    const one = new Uint8Array(prefix.length + control.length + image.length + 1);
    one.set(prefix);
    one.set(control, prefix.length);
    one.set(image, prefix.length + control.length);
    one[one.length - 1] = 0x3b;
    frames.push({ bytes: one, x, y, w: fw, h: fh, disposal, delay, transparent });
    control = new Uint8Array();
    delay = 0.1;
    disposal = 0;
    transparent = false;
    p = end;
  }
  if (!frames.length) throw fail();
  return { w, h, background, frames };
}
export interface ReferenceMedia {
  duration: number;
  starts: number[];
  element: HTMLElement;
  show: (frame: number) => void;
  dispose: () => void;
}
function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}
export async function gifMedia(buffer: ArrayBuffer): Promise<ReferenceMedia> {
  const { w, h, background, frames } = gifParts(buffer);
  // Cap stored decoded pixels, even for highly compressed / unusually long clips.
  const scale = Math.min(1, 512 / Math.max(w, h), Math.sqrt((48 * 1024 * 1024) / (4 * w * h * frames.length)));
  const width = Math.max(1, Math.round(w * scale)),
    height = Math.max(1, Math.round(h * scale));
  const live = canvas(width, height),
    ctx = live.getContext('2d');
  if (!ctx) throw Error('No canvas renderer.');
  const stills: HTMLCanvasElement[] = [],
    starts: number[] = [];
  let duration = 0;
  if (!frames[0].transparent) {
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, width, height);
  }
  for (const f of frames) {
    const saved = f.disposal === 3 ? ctx.getImageData(0, 0, width, height) : null;
    const url = URL.createObjectURL(new Blob([Uint8Array.from(f.bytes)], { type: 'image/gif' }));
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      ctx.drawImage(image, (f.x * width) / w, (f.y * height) / h, (f.w * width) / w, (f.h * height) / h);
    } finally {
      URL.revokeObjectURL(url);
    }
    const copy = canvas(width, height);
    copy.getContext('2d')?.drawImage(live, 0, 0);
    stills.push(copy);
    starts.push(duration);
    duration += f.delay;
    if (f.disposal === 2) {
      ctx.clearRect((f.x * width) / w, (f.y * height) / h, (f.w * width) / w, (f.h * height) / h);
      if (!f.transparent) {
        ctx.fillStyle = background;
        ctx.fillRect((f.x * width) / w, (f.y * height) / h, (f.w * width) / w, (f.h * height) / h);
      }
    } else if (saved) ctx.putImageData(saved, 0, 0);
  }
  return {
    duration,
    starts,
    element: live,
    show(index) {
      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(stills[index], 0, 0);
    },
    dispose() {
      stills.length = 0;
    },
  };
}
