import type { Move } from '../../src/data/moveFile/move';
import { beginFileRead, button, input, report, handles, element } from './editorDom';
import { draftBackup } from './editorDraftRead';
import { exportMove } from './editorEdit';
import { moveTreePanel } from './editorTreePanel';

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

function downloadJson(bytes: string, name: string) {
  const href = URL.createObjectURL(new Blob([bytes], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = href;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
}

export function fileControls(
  current: () => Move | undefined,
  open: (value: unknown) => void,
  create: (move: Move) => Promise<void>
): void {
  button('export').onclick = () => {
    try {
      const doc = current();
      if (!doc) return;
      downloadJson(exportMove(doc), doc.id + '.json');
    } catch (e) {
      report(String(e));
    }
  };
  button('draft-backup').onclick = () => {
    try {
      const doc = current();
      if (!doc) return;
      downloadJson(draftBackup(doc), doc.id + '.draft-backup.json');
      report('Draft backup download requested. Check your downloads; this file is not game-ready.');
    } catch (e) {
      report(String(e));
    }
  };
  moveTreePanel(element('tree-extra', HTMLSpanElement), current, create, report);
  const picker = input('file');
  picker.onchange = async () => {
    const file = picker.files?.[0];
    // Capture the chosen File before resetting, so retrying the same filename works and
    // a stale read never clears the new picker selection.
    picker.value = '';
    if (!file) return;
    const active = beginFileRead();
    let text: string;
    try {
      text = await file.text();
    } catch (e) {
      if (active()) report(String(e));
      return;
    }
    if (!active()) return;
    try {
      open(JSON.parse(text));
    } catch (e) {
      report(String(e));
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
