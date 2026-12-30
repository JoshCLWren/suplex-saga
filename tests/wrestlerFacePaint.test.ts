import { beforeEach, expect, test, vi } from 'vitest';

interface FakeImage {
  onload?: () => void;
  onerror?: () => void;
  src: string;
}

let images: FakeImage[] = [];
let paintFace: (box: HTMLElement, cell: number) => void;

function faceBox() {
  const classes = new Set<string>();
  return {
    style: { backgroundImage: '', backgroundSize: '', backgroundPosition: '' },
    classList: {
      add: (name: string) => void classes.add(name),
      remove: (name: string) => void classes.delete(name),
    },
    classes,
  };
}

beforeEach(async () => {
  vi.resetModules();
  images = [];
  vi.stubGlobal(
    'Image',
    class {
      onload?: () => void;
      onerror?: () => void;
      src = '';
      constructor() {
        images.push(this as unknown as FakeImage);
      }
    }
  );
  ({ paintFace } = await import('../src/ui/wrestlerFaces'));
});

test('paints the right sheet cell and marks it painted only once the sheet loads', async () => {
  const face = faceBox();
  paintFace(face as unknown as HTMLElement, 50);
  expect(face.style.backgroundImage).toBe('url(assets/3d/faces/sheet1.webp)');
  expect(face.style.backgroundSize).toBe('800% 600%');
  expect(face.style.backgroundPosition).toBe(`${(2 / 7) * 100}% 0%`);
  expect(face.classes.has('painted')).toBe(false);
  images[0].onload!();
  await vi.waitFor(() => expect(face.classes.has('painted')).toBe(true));
});

test('loads one sheet image for every tile that uses it', () => {
  const first = faceBox();
  const second = faceBox();
  paintFace(first as unknown as HTMLElement, 1);
  paintFace(second as unknown as HTMLElement, 40);
  expect(images).toHaveLength(1);
  expect(images[0].src).toBe('assets/3d/faces/sheet0.webp');
});

test('a late sheet load does not paint a tile that switched to another sheet', async () => {
  const face = faceBox();
  paintFace(face as unknown as HTMLElement, 1);
  paintFace(face as unknown as HTMLElement, 49);
  expect(images).toHaveLength(2);
  images[0].onload!();
  await Promise.resolve();
  expect(face.classes.has('painted')).toBe(false);
  images[1].onload!();
  await vi.waitFor(() => expect(face.classes.has('painted')).toBe(true));
});

test('paints both individual source-quality portraits without requesting a legacy sheet', async () => {
  const face = faceBox();
  paintFace(face as unknown as HTMLElement, -1);
  expect(face.style.backgroundImage).toBe('url(assets/3d/source-quality/kojiro-sakamoto.9991fdf3.webp)');
  expect(face.style.backgroundSize).toBe('100% 100%');
  expect(face.style.backgroundPosition).toBe('center');
  paintFace(face as unknown as HTMLElement, -2);
  images[0].onload!();
  await Promise.resolve();
  expect(face.classes.has('painted')).toBe(false);
  expect(images[1].src).toBe('assets/3d/source-quality/tane-whakatau.bacdcb5b.webp');
  images[1].onload!();
  await vi.waitFor(() => expect(face.classes.has('painted')).toBe(true));
});
