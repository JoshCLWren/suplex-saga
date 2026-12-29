import type { Move } from '../../src/data/moveFile/move';
import { button, input, report, handles, element } from './editorDom';
import { exportMove } from './editorEdit';
import { filePicker } from './editorFilePick';

export function playbackControls(
  durationOf: () => number,
  time: () => number,
  setTime: (next: number) => void,
  draw: () => void
) {
  let playbackFrame = 0;
  let playing = false,
    lastTick: number | undefined;
  let speed = 0.5;
  const play = button('play');
  const speedButton = button('speed');
  speedButton.onclick = () => {
    speed = speed === 0.5 ? 1 : speed === 1 ? 0.25 : 0.5;
    speedButton.textContent = speed + '×';
  };
  const stop = () => {
    playing = false;
    cancelAnimationFrame(playbackFrame);
    lastTick = undefined;
    play.textContent = 'Play';
  };
  function tick(now: number) {
    if (!playing) return;
    const duration = durationOf();
    if (!duration) {
      stop();
      return;
    }
    const delta = lastTick === undefined ? 0 : ((now - lastTick) / 1000) * speed;
    lastTick = now;
    setTime((time() + Math.min(0.12, delta)) % duration);
    draw();
    playbackFrame = requestAnimationFrame(tick);
  }
  play.onclick = () => {
    if (playing) {
      stop();
      draw();
    } else {
      playing = true;
      lastTick = undefined;
      play.textContent = 'Pause';
      playbackFrame = requestAnimationFrame(tick);
    }
  };
  return { stop, isPlaying: () => playing };
}

export function fileControls(current: () => Move | undefined, open: (value: unknown) => void): void {
  button('export').onclick = () => {
    try {
      const doc = current();
      if (!doc) return;
      const checked = exportMove(doc);
      const blob = new Blob([doc.status === 'ready' ? JSON.stringify(doc, null, 2) + '\n' : checked], {
        type: 'application/json',
      });
      const href = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = href;
      link.download = doc.id + '.json';
      link.click();
      setTimeout(() => URL.revokeObjectURL(href), 1000);
    } catch (e) {
      report(String(e));
    }
  };
  const pick = filePicker(open);
  input('file').onchange = async () => {
    try {
      const file = input('file').files?.[0];
      if (file) await pick(() => file.text());
    } catch (e) {
      report(String(e));
    } finally {
      input('file').value = '';
    }
  };
}

export function clearPreview(
  renderer: { domElement: HTMLCanvasElement },
  clipping: { clear(): void },
  refresh: () => void
) {
  renderer.domElement.style.visibility = 'hidden';
  clipping.clear();
  handles.replaceChildren();
  element('clock', HTMLSpanElement).textContent = '0.00s / 0.00s';
  refresh();
}
