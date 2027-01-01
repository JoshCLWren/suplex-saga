import { afterEach, beforeEach, expect, test, vi } from 'vitest';

vi.mock('../src/scenes/three/previewIdle', () => ({
  PREVIEW_FRAME_HEIGHT: 600,
  PREVIEW_FRAME_WIDTH: 360,
  PREVIEW_FRAME_MS: 200,
  renderPreviewIdle: vi.fn(),
}));

import { renderPreviewIdle } from '../src/scenes/three/previewIdle';
import { disposeWrestlerPreview, showWrestlerPreview } from '../src/ui/wrestlerPreview';

const portrait = 'url(kojiro.webp)';
const render = vi.mocked(renderPreviewIdle);
const drawImage = vi.fn();
const context = { clearRect: vi.fn(), drawImage, globalAlpha: 1, globalCompositeOperation: 'source-over' };
const media = { matches: false };
const documentState = {
  hidden: false,
  querySelector: vi.fn().mockReturnValue(null),
  createElement: vi.fn(),
};

function selectedBox() {
  const append = vi.fn();
  const box = {
    style: { backgroundImage: portrait },
    isConnected: true,
    getClientRects: () => [{}],
    append,
  };
  return { box, append, element: box as unknown as HTMLElement };
}

function frame(): HTMLCanvasElement {
  return documentState.createElement();
}

beforeEach(() => {
  vi.useFakeTimers();
  documentState.hidden = false;
  media.matches = false;
  drawImage.mockClear();
  documentState.createElement.mockImplementation(() => ({
    style: {},
    dataset: {},
    setAttribute: vi.fn(),
    getContext: () => context,
    remove: vi.fn(),
  }));
  vi.stubGlobal('document', documentState);
  vi.stubGlobal('matchMedia', () => media);
  render.mockReset().mockResolvedValue([frame(), frame()]);
});

afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

test('renders just the selected preview once, pauses when hidden, and restores its portrait', async () => {
  const { element, box, append } = selectedBox();
  showWrestlerPreview(element, 'kojiro');
  await vi.advanceTimersByTimeAsync(200);
  expect(render).toHaveBeenCalledOnce();
  expect(append).toHaveBeenCalledOnce();
  expect(box.style.backgroundImage).toBe('none');
  showWrestlerPreview(element, 'kojiro');
  expect(render).toHaveBeenCalledOnce();

  await vi.advanceTimersByTimeAsync(200);
  const visibleDraws = drawImage.mock.calls.length;
  expect(visibleDraws).toBeGreaterThan(1);
  documentState.hidden = true;
  await vi.advanceTimersByTimeAsync(400);
  expect(drawImage).toHaveBeenCalledTimes(visibleDraws);

  disposeWrestlerPreview(element);
  expect(box.style.backgroundImage).toBe(portrait);
  await vi.advanceTimersByTimeAsync(400);
  expect(drawImage).toHaveBeenCalledTimes(visibleDraws);
});

test('reduced motion stays on the static portrait without loading a model', async () => {
  media.matches = true;
  const { element, box } = selectedBox();
  showWrestlerPreview(element, 'kojiro');
  await vi.advanceTimersByTimeAsync(500);
  expect(render).not.toHaveBeenCalled();
  expect(box.style.backgroundImage).toBe(portrait);
});

test('a cancelled asynchronous model load cannot replace the new selection', async () => {
  let resolveOld: (frames: HTMLCanvasElement[]) => void = () => {};
  render.mockImplementationOnce(() => new Promise((resolve) => (resolveOld = resolve)));
  const { element, box, append } = selectedBox();
  showWrestlerPreview(element, 'kojiro');
  await vi.advanceTimersByTimeAsync(200);
  box.style.backgroundImage = 'url(tane.webp)';
  showWrestlerPreview(element, 'tane');
  await vi.advanceTimersByTimeAsync(200);
  resolveOld([frame()]);
  await Promise.resolve();
  expect(append).toHaveBeenCalledOnce();
  expect(render).toHaveBeenCalledTimes(2);
  disposeWrestlerPreview(element);
  expect(box.style.backgroundImage).toBe('url(tane.webp)');
});
